import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { AuthClient } from '@supabase/supabase-js'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createAuthService } from './authService'

// SEC-001 (architecture 8.1): nobody gets into an account by registering its email address with a password, or by changing
// their own account's address to it, in whatever order things happen. Runs against the real local auth server; apps/backend/scripts/test-sign-in-takeover.sh sets these
// values and starts a second auth server with the settings from before the fix, to prove that the test sees a takeover.
const env = {
  authUrl: process.env.TAKEOVER_TEST_AUTH_URL ?? '',
  oldSettingsAuthUrl: process.env.TAKEOVER_TEST_OLD_SETTINGS_AUTH_URL ?? '',
  publishableKey: process.env.TAKEOVER_TEST_PUBLISHABLE_KEY ?? '',
  secretKey: process.env.TAKEOVER_TEST_SECRET_KEY ?? '',
  mailUrl: process.env.TAKEOVER_TEST_MAIL_URL ?? '',
  databaseContainer: process.env.TAKEOVER_TEST_DB_CONTAINER ?? '',
}
const hasStack = Object.values(env).every((value) => value !== '')

type Server = 'current' | 'oldSettings'

const newClient = (server: Server) =>
  new AuthClient({
    url: server === 'current' ? env.authUrl : env.oldSettingsAuthUrl,
    headers: { apikey: env.publishableKey },
    storageKey: `takeover-${randomBytes(6).toString('hex')}`,
    persistSession: false,
    autoRefreshToken: false,
  })

const sql = (statement: string, role = 'postgres') =>
  execFileSync(
    'docker',
    ['exec', '-i', env.databaseContainer, 'psql', '-U', role, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAtX'],
    { input: statement, encoding: 'utf8', timeout: 60_000 },
  ).trim()

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const readJson = async (path: string): Promise<Record<string, unknown>> => {
  const body: unknown = await (await fetch(`${env.mailUrl}${path}`)).json()
  if (!isRecord(body)) throw new Error('The mail catcher did not answer with an object')
  return body
}

/** The newest email to this address, or null when none arrived. */
const newestEmail = async (email: string): Promise<string | null> => {
  const { messages } = await readJson(`/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
  const newest: unknown = Array.isArray(messages) ? messages[0] : undefined
  if (!isRecord(newest) || typeof newest.ID !== 'string') return null
  const { HTML } = await readJson(`/api/v1/message/${newest.ID}`)
  if (typeof HTML !== 'string') throw new Error('The email has no body')
  return HTML
}

const codeIn = (body: string): string | undefined => />\s*(\d{6})\s*</.exec(body)?.[1]

const linkIn = (body: string): string | undefined => /href="([^"]+)"/.exec(body)?.[1]?.replaceAll('&amp;', '&')

const openNewestLink = async (email: string) => {
  const link = linkIn((await newestEmail(email)) ?? '')
  if (!link) throw new Error('The email has no link')
  await fetch(link, { redirect: 'manual' })
}

/** Moves this address's last emails back in time, so the test doesn't wait for real. */
const timePasses = (email: string, seconds: number) =>
  sql(`update auth.users set confirmation_sent_at = confirmation_sent_at - interval '${seconds} seconds',
    recovery_sent_at = recovery_sent_at - interval '${seconds} seconds' where email = '${email}'`)

const hasStoredPassword = (email: string) =>
  sql(`select count(*) from auth.users where email = '${email}' and coalesce(encrypted_password, '') <> ''`) !== '0'

// Only the table's owner may switch a trigger off, so this uses the local superuser. No hosted project has that login.
const setTrigger = (name: 'keep_no_password' | 'refuse_email_change', state: 'enable' | 'disable') =>
  sql(`alter table auth.users ${state} trigger ${name}`, 'supabase_admin')

const migration = new URL('../../../apps/backend/supabase/migrations/20270110100000_no_passwords.sql', import.meta.url)

/** The part of the migration that cleans up what was there before it. */
const cleanUpAsTheMigrationDoes = () => {
  const cleaning = readFileSync(migration, 'utf8').split('-- What was there before')[1]
  if (!cleaning) throw new Error('The migration has no cleaning part')
  sql(`--${cleaning}`)
}

/** What the server and an operator use, with the secret key. */
const newAdmin = () =>
  new AuthClient({
    url: env.authUrl,
    headers: { apikey: env.secretKey, Authorization: `Bearer ${env.secretKey}` },
    persistSession: false,
    autoRefreshToken: false,
  }).admin

/** One address, its owner with the app, and a stranger who knows only the address. */
const newScene = (server: Server) => {
  const email = `takeover-${randomBytes(6).toString('hex')}@example.com`
  const password = randomBytes(12).toString('hex')
  const strangerSessions: string[] = []
  const appClient = newClient(server)
  const app = createAuthService(appClient)

  const asksForACode = () => app.sendEmailCode(email)

  return {
    email,
    password,
    app,
    appClient,
    aMinutePasses: () => timePasses(email, 61),
    stranger: {
      registers: async () => {
        const { data } = await newClient(server).signUp({ email, password })
        if (data.session) strangerSessions.push(data.session.access_token)
      },
      asksForACode: () => newClient(server).signInWithOtp({ email }),
      asksForAReset: () => newClient(server).resetPasswordForEmail(email),
    },
    owner: {
      asksForACode,
      /** Types the code of the newest email. With no email yet, asks for a code first, as a person would. */
      typesTheNewestCode: async () => {
        if ((await newestEmail(email)) === null) await asksForACode()
        const code = codeIn((await newestEmail(email)) ?? '')
        return code ? app.verifyEmailCode(email, code) : 'noCodeArrived'
      },
      opensTheLink: () => openNewestLink(email),
    },
    /** Every way the stranger is inside the account now. */
    waysIn: async (): Promise<string[]> => {
      const ways: string[] = []
      const { data } = await newClient(server).signInWithPassword({ email, password })
      if (data.session) ways.push('password')
      for (const token of strangerSessions) {
        const { data: found } = await newClient(server).getUser(token)
        if (found.user) ways.push('session from the registration')
      }
      return ways
    },
  }
}

type Scene = ReturnType<typeof newScene>
type Order = { name: string; isStrangerFirst: boolean; run: (scene: Scene) => Promise<unknown> }

/** Each order ends with the owner's sign-in; `run` answers its result. */
const orders: Order[] = [
  {
    name: 'the stranger registers, later the owner asks for a code',
    isStrangerFirst: true,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await stranger.registers()
      aMinutePasses()
      await owner.asksForACode()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: "the owner types the code from the stranger's registration",
    isStrangerFirst: true,
    run: async ({ stranger, owner }) => {
      await stranger.registers()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: "the owner asks too soon, so only the registration's code is there",
    isStrangerFirst: true,
    run: async ({ stranger, owner }) => {
      await stranger.registers()
      await owner.asksForACode()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: 'the owner asks first, the stranger registers before the code is typed',
    isStrangerFirst: false,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await owner.asksForACode()
      aMinutePasses()
      await stranger.registers()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: 'the stranger registers before and after the owner asks',
    isStrangerFirst: true,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await stranger.registers()
      aMinutePasses()
      await owner.asksForACode()
      aMinutePasses()
      await stranger.registers()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: 'the stranger registers twice',
    isStrangerFirst: true,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await stranger.registers()
      aMinutePasses()
      await stranger.registers()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: 'the stranger registers, then asks for a code',
    isStrangerFirst: true,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await stranger.registers()
      aMinutePasses()
      await stranger.asksForACode()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: 'the stranger registers and asks for a password reset, and the owner opens its link',
    isStrangerFirst: true,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await stranger.registers()
      aMinutePasses()
      await stranger.asksForAReset()
      await owner.opensTheLink()
      aMinutePasses()
      await owner.asksForACode()
      return owner.typesTheNewestCode()
    },
  },
  {
    name: 'the address already has an account',
    isStrangerFirst: false,
    run: async ({ aMinutePasses, stranger, owner }) => {
      await owner.asksForACode()
      const result = await owner.typesTheNewestCode()
      aMinutePasses()
      await stranger.registers()
      await stranger.asksForAReset()
      return result
    },
  },
]

/** A stranger signed in to an account of their own, who wants the owner's address on it. */
const newAddressScene = async () => {
  const stranger = newScene('current')
  const owner = newScene('current')
  expect(await stranger.owner.typesTheNewestCode()).toBe('signedIn')

  return {
    stranger,
    owner,
    asksForTheChange: async () => (await stranger.appClient.updateUser({ email: owner.email })).error?.status ?? 'accepted',
    /** The worst case: everybody opens the link they were sent. */
    everybodyOpensTheirLink: async () => {
      await openNewestLink(stranger.email)
      await openNewestLink(owner.email)
    },
    /** Signs the owner in and says whether the stranger's session is in the same account. */
    doTheyShareAnAccount: async () => {
      expect(await owner.owner.asksForACode()).toBe('sent')
      expect(await owner.owner.typesTheNewestCode()).toBe('signedIn')
      const { data } = await stranger.appClient.getUser()
      expect(data.user).not.toBeNull()
      return data.user?.id === (await owner.app.current()).userId
    },
  }
}

/** True once both sign-in emails, for a new and for a returning person, show a code. */
const areEmailsReady = async (server: Server): Promise<boolean> => {
  const { aMinutePasses, owner } = newScene(server)
  if ((await owner.typesTheNewestCode()) !== 'signedIn') return false
  aMinutePasses()
  await owner.asksForACode()
  return (await owner.typesTheNewestCode()) === 'signedIn'
}

// An auth server that starts before the gateway can't load our emails yet. It sends its own, without a code, and tries
// again after 10 seconds.
const waitForEmails = async (server: Server) => {
  const deadline = Date.now() + 60_000
  while (!(await areEmailsReady(server))) {
    if (Date.now() > deadline) throw new Error(`No sign-in code in the emails of the ${server} auth server after a minute`)
    await new Promise((resolve) => setTimeout(resolve, 1_000))
  }
}

// Each order takes several requests and emails, on a machine that may be busy.
describe.skipIf(!hasStack)('sign-in against the real auth server', { timeout: 30_000 }, () => {
  beforeAll(async () => {
    await waitForEmails('current')
    await waitForEmails('oldSettings')
  }, 130_000)

  afterEach(() => {
    sql(`delete from auth.users where email like 'takeover-%@example.com'`)
  })

  describe('a stranger who registers the address with a password never gets in', () => {
    it.each(orders)('$name', async ({ run }) => {
      const scene = newScene('current')
      expect(await run(scene)).toBe('signedIn')
      expect(await scene.waysIn()).toEqual([])
      expect(hasStoredPassword(scene.email)).toBe(false)
    })

    it('a password set from inside the account is not kept either', async () => {
      const scene = newScene('current')
      await scene.owner.asksForACode()
      expect(await scene.owner.typesTheNewestCode()).toBe('signedIn')
      await scene.appClient.updateUser({ password: scene.password })
      expect(await scene.waysIn()).toEqual([])
      expect(hasStoredPassword(scene.email)).toBe(false)
    })
  })

  describe("a stranger who changes their own account's address to the owner's never shares the owner's account", () => {
    afterEach(() => {
      setTrigger('refuse_email_change', 'enable')
    })

    it('the change is refused, and the links in its emails do nothing', async () => {
      const scene = await newAddressScene()
      expect(await scene.asksForTheChange()).toBeGreaterThanOrEqual(400)
      await scene.everybodyOpensTheirLink()
      expect(await scene.doTheyShareAnAccount()).toBe(false)
    })

    it('a change that was waiting when the migration ran is gone', async () => {
      setTrigger('refuse_email_change', 'disable')
      const scene = await newAddressScene()
      expect(await scene.asksForTheChange()).toBe('accepted')
      cleanUpAsTheMigrationDoes()
      // Still off: the cleaning alone must be enough.
      await scene.everybodyOpensTheirLink()
      expect(await scene.doTheyShareAnAccount()).toBe(false)
    })

    it('a waiting change that came in another way is never completed', async () => {
      setTrigger('refuse_email_change', 'disable')
      const scene = await newAddressScene()
      expect(await scene.asksForTheChange()).toBe('accepted')
      setTrigger('refuse_email_change', 'enable')
      await scene.everybodyOpensTheirLink()
      expect(await scene.doTheyShareAnAccount()).toBe(false)
    })

    it('without the trigger, both are in one account', async () => {
      setTrigger('refuse_email_change', 'disable')
      const scene = await newAddressScene()
      expect(await scene.asksForTheChange()).toBe('accepted')
      await scene.everybodyOpensTheirLink()
      expect(await scene.doTheyShareAnAccount()).toBe(true)
    })

    it('an operator can still correct an address, and the server can delete the account', async () => {
      const before = newScene('current')
      const after = newScene('current')
      expect(await before.owner.typesTheNewestCode()).toBe('signedIn')
      const { userId } = await before.app.current()
      if (!userId) throw new Error('Not signed in')

      const { error } = await newAdmin().updateUserById(userId, { email: after.email, email_confirm: true })
      expect(error).toBeNull()
      before.aMinutePasses()
      timePasses(after.email, 61)
      expect(await after.owner.typesTheNewestCode()).toBe('signedIn')
      expect((await after.app.current()).userId).toBe(userId)

      // The old address is in no record of the account, so whoever has it now gets an account of their own.
      expect(sql(`select count(*) from auth.identities where identity_data::text like '%${before.email}%'`)).toBe('0')
      timePasses(before.email, 61)
      expect(await before.owner.asksForACode()).toBe('sent')
      expect(await before.owner.typesTheNewestCode()).toBe('signedIn')
      expect((await before.app.current()).userId).not.toBe(userId)

      expect((await newAdmin().deleteUser(userId)).error).toBeNull()
      expect(sql(`select count(*) from auth.users where id = '${userId}'`)).toBe('0')
    })

    // The repair after a restore, when two accounts have the same address (backend README, "Restoring a backup").
    it('an account whose address and email method were taken away gets a new address, and its owner gets in again', async () => {
      const before = newScene('current')
      const after = newScene('current')
      expect(await before.owner.typesTheNewestCode()).toBe('signedIn')
      const { userId } = await before.app.current()
      if (!userId) throw new Error('Not signed in')

      sql(`update auth.users set email = null where id = '${userId}';
        delete from auth.identities where user_id = '${userId}' and provider = 'email'`)
      try {
        const { error } = await newAdmin().updateUserById(userId, { email: after.email, email_confirm: true })
        expect(error).toBeNull()
        expect(sql(`select identity_data ->> 'email' from auth.identities where user_id = '${userId}' and provider = 'email'`)).toBe(after.email)
        timePasses(after.email, 61)
        expect(await after.owner.typesTheNewestCode()).toBe('signedIn')
        expect((await after.app.current()).userId).toBe(userId)
      } finally {
        // By id: without an address, the clean-up after each test would not find it.
        sql(`delete from auth.users where id = '${userId}'`)
      }
    })
  })

  describe('the code by email works', () => {
    it('for a new person, and again when they come back', async () => {
      const scene = newScene('current')
      expect(await scene.owner.asksForACode()).toBe('sent')
      expect(await scene.owner.typesTheNewestCode()).toBe('signedIn')
      const first = await scene.app.current()
      await scene.app.signOut()

      scene.aMinutePasses()
      expect(await scene.owner.asksForACode()).toBe('sent')
      expect(await scene.owner.typesTheNewestCode()).toBe('signedIn')
      expect(first.userId).not.toBeNull()
      expect(await scene.app.current()).toEqual(first)
    })

    it('once a minute at most, and for 10 minutes', async () => {
      const scene = newScene('current')
      expect(await scene.owner.asksForACode()).toBe('sent')
      expect(await scene.owner.asksForACode()).toBe('rateLimited')
      timePasses(scene.email, 601)
      expect(await scene.owner.typesTheNewestCode()).toBe('invalidCode')
    })
  })

  // Without these, a test that can no longer see a takeover would pass for ever.
  describe('each half of the fix is needed', () => {
    afterEach(() => {
      setTrigger('keep_no_password', 'enable')
    })

    it.each(orders)('settings and database from before the fix: $name', async ({ isStrangerFirst, run }) => {
      setTrigger('keep_no_password', 'disable')
      const scene = newScene('oldSettings')
      expect(await run(scene)).toBe('signedIn')
      expect(await scene.waysIn()).toEqual(isStrangerFirst ? ['password', 'session from the registration'] : [])
    })

    it('without confirmations, registering gives a session that stays', async () => {
      const scene = newScene('oldSettings')
      await scene.stranger.registers()
      expect(await scene.owner.typesTheNewestCode()).toBe('signedIn')
      expect(await scene.waysIn()).toEqual(['session from the registration'])
    })

    it("without the trigger, the registration's code confirms the stranger's password", async () => {
      setTrigger('keep_no_password', 'disable')
      const scene = newScene('current')
      await scene.stranger.registers()
      expect(await scene.owner.typesTheNewestCode()).toBe('signedIn')
      expect(await scene.waysIn()).toEqual(['password'])
    })
  })
})
