/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createOnboardingRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { aiConsentStatusFor, consentMajorOf, createAiConsentGate, type AiConsentGate } from './aiConsent'
import { consentLanguageOf, aiConsentPlaceholders, aiConsentText, aiConsentVersionFor, aiLoggingConsentPurpose } from './consts'
import { openOnboardingRepository } from './healthConsent'
import { createAppSync, type AppSync } from './sync'
import { openTestDatabase } from './sync/testDatabase'

jest.mock('expo-secure-store', () => ({}))

// The AI reading consent gate (snap-confirm 15) on a real phone database and the app's real sync, with a fake server.

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-11-30T10:00:00.000Z')

const signedIn: AuthService = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
}

type Push = { p_table: string; p_records: { op: string; record: Record<string, unknown> }[] }

const fakeServer = () => {
  const pushes: Push[] = []
  let isDown = false
  const rpc: RpcCaller = async (fn, args) => {
    if (isDown) throw new Error('offline')
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const push = args as unknown as Push
      pushes.push(push)
      return { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: '2026-11-30T10:00:01.000000+00:00' })) }, error: null }
    }
    return { data: { records: [], next_cursor: null, has_more: false }, error: null }
  }
  return { rpc, pushes, goDown: () => (isDown = true) }
}

let db: SqlDatabase
let server: ReturnType<typeof fakeServer>
let sync: AppSync
let gate: AiConsentGate

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
  server = fakeServer()
  sync = await createAppSync({
    db,
    backend: { auth: signedIn, rpc: server.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    scheduler: { timers: { setTimeout: () => 0 as unknown as ReturnType<typeof setTimeout>, clearTimeout: () => undefined } },
  })
  gate = createAiConsentGate({ openConsents: async () => createOnboardingRepository(db), openSync: async () => sync, newId, now })
  // Decision 44: the health-data consent comes first. Granted in onboarding and already on the server (not queued).
  await db.run(
    "INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('health', 'healthProcessing', '2026-11-29-eu', 1, '2026-11-30T09:00:00.000Z', '2026-11-30T09:00:00.000Z')",
  )
})

afterEach(() => sync.stop())

describe('the consent text version', () => {
  it('is {major}.{minor}-{language}, in the language the text was shown in', () => {
    expect(aiConsentVersionFor('az')).toBe(`${aiConsentText.major}.${aiConsentText.minor}-az`)
    expect(consentLanguageOf('ja')).toBe('ja')
    expect(consentLanguageOf('en-XA')).toBe('en')
    expect(consentLanguageOf('de')).toBe('en')
    // Fits the server's 32-character column and its version pattern.
    expect(consentMajorOf(aiConsentVersionFor('az'))).toBe(aiConsentText.major)
  })

  it('stays at major 0 exactly while a vendor or counsel placeholder is unfilled (snap-confirm 15.2)', () => {
    const isUnfilled = Object.entries(aiConsentPlaceholders).some(([name, value]) => value === `{${name}}`)
    // When the vendor is chosen and these are filled, raise aiConsentText to 1.0 in the same change.
    expect(aiConsentText.major === 0).toBe(isUnfilled)
  })
})

describe('aiConsentStatusFor', () => {
  it('reads the latest decision against the current major', () => {
    expect(aiConsentStatusFor(null, 1)).toBe('needed')
    expect(aiConsentStatusFor({ granted: false, version: '1.0-en' }, 1)).toBe('needed')
    expect(aiConsentStatusFor({ granted: true, version: '1.0-en' }, 1)).toBe('granted')
    expect(aiConsentStatusFor({ granted: true, version: '2.3-ja' }, 1)).toBe('granted')
    expect(aiConsentStatusFor({ granted: true, version: '1.4-az' }, 2)).toBe('changed')
    expect(aiConsentStatusFor({ granted: true, version: 'test' }, 0)).toBe('changed')
  })
})

describe('createAiConsentGate', () => {
  it('is "needed" before the user is asked', async () => {
    expect(await gate.status()).toBe('needed')
  })

  it('stores a grant with purpose, version, time and device, and queues it for the server', async () => {
    await gate.decide(true, 'az')

    expect(await gate.status()).toBe('granted')
    expect(await createOnboardingRepository(db).latestConsent(aiLoggingConsentPurpose)).toEqual({
      id: expect.any(String),
      purpose: 'aiLogging',
      version: aiConsentVersionFor('az'),
      granted: true,
      recordedAt: '2026-11-30T10:00:00.000Z',
      deviceId: sync.deviceId,
      language: null,
      phoneDecidedAt: '2026-11-30T10:00:00.000Z',
      madeAfter: null,
      orderUnknownWith: null,
    })
    expect(await sync.outbox.pendingIds('consents')).toEqual(new Set([expect.any(String)]))
  })

  it('beforeRead pushes the waiting decision to the server\'s consents table in its own columns', async () => {
    await gate.decide(true, 'ja')
    await gate.beforeRead()

    expect(server.pushes).toEqual([
      {
        p_health_epoch: 0,
        p_table: 'consents',
        p_records: [
          {
            op: 'insert',
            record: {
              id: expect.any(String),
              updated_at: '2026-11-30T10:00:00.000Z',
              deleted: false,
              device_id: sync.deviceId,
              purpose: 'ai_logging',
              item: null,
              consent_version: aiConsentVersionFor('ja'),
              granted: true,
              decided_at: '2026-11-30T10:00:00.000Z',
              language: null,
              phone_decided_at: '2026-11-30T10:00:00.000Z',
              made_after: null,
            },
          },
        ],
      },
    ])
    expect((await sync.outbox.pendingIds('consents')).size).toBe(0)
  })

  it('beforeRead does nothing when no decision is waiting', async () => {
    await gate.beforeRead()
    expect(server.pushes).toEqual([])
  })

  it('beforeRead never throws: offline, the decision stays queued for the next sync', async () => {
    await gate.decide(true, 'en')
    server.goDown()
    await expect(gate.beforeRead()).resolves.toBeUndefined()
    expect((await sync.outbox.pendingIds('consents')).size).toBe(1)
  })

  it('withdrawing is a new "no" row; the status goes back to "needed" and only the "no" is pushed', async () => {
    await gate.decide(true, 'en')
    await gate.decide(false, 'en')
    expect(await gate.status()).toBe('needed')
    await gate.beforeRead()
    // The "yes" was still waiting to be sent: after a "no" it never goes to the server (RF-225). The phone keeps both.
    expect(server.pushes[0]?.p_records.map(({ record }) => record.granted)).toEqual([false])
    expect(await db.getFirst("SELECT count(*) AS rows FROM consents WHERE purpose = 'aiLogging'")).toEqual({ rows: 2 })
  })

  it('a grant of an older major is "changed" (asked again with the changed line)', async () => {
    const later = createAiConsentGate({
      openConsents: async () => createOnboardingRepository(db),
      openSync: async () => sync,
      newId,
      now,
      currentMajor: aiConsentText.major + 1,
    })
    await gate.decide(true, 'en')
    expect(await later.status()).toBe('changed')
  })

  it('decision 44: without the health-data consent, a grant is refused and nothing is stored or queued', async () => {
    await db.run("DELETE FROM consents WHERE id = 'health'")
    expect(await gate.hasHealthConsent()).toBe(false)

    await expect(gate.decide(true, 'en')).rejects.toMatchObject({ code: 'healthConsentRequired' })
    expect(await gate.status()).toBe('needed')
    expect((await sync.outbox.pendingIds('consents')).size).toBe(0)
  })

  it('decision 44: withdrawing the health-data consent turns AI reading off; health back on does not restore it', async () => {
    const consents = createOnboardingRepository(db)
    await gate.decide(true, 'en')
    expect(await gate.status()).toBe('granted')

    expect(await consents.withdrawHealthConsent({ version: '2026-11-29-eu', recordedAt: '2026-11-30T11:00:00.000Z', deviceId: sync.deviceId, newId })).toEqual({
      aiWithdrawn: true,
    })
    expect(await gate.hasHealthConsent()).toBe(false)
    expect(await gate.status()).toBe('needed')

    await consents.recordConsent({ id: newId(), purpose: 'healthProcessing', version: '2026-11-29-eu', granted: true, recordedAt: '2026-11-30T12:00:00.000Z' })
    expect(await gate.hasHealthConsent()).toBe(true)
    expect(await gate.status()).toBe('needed')

    // Both rows of the cascade reach the server, health first. The AI "yes" that was still waiting doesn't (RF-225).
    await sync.syncNow()
    expect(server.pushes.flatMap(({ p_records }) => p_records.map(({ record }) => `${String(record.purpose)}:${String(record.granted)}`))).toEqual([
      'health_processing:false',
      'ai_logging:false',
      'health_processing:true',
    ])
  })

  it('consent ruling 3 through the gate: withdrawHealth turns both off, a "yes" turns only health back on', async () => {
    let tick = 0
    const later = () => new Date(Date.parse('2026-11-30T10:00:00.000Z') + (tick += 1) * 60_000)
    const azGate = createAiConsentGate({ openConsents: async () => createOnboardingRepository(db), openSync: async () => sync, newId, now: later, region: 'az' })
    expect(await azGate.healthText()).toEqual({ market: 'az', needsAppUpdate: false, reason: 'textChanged' })
    await azGate.decide(true, 'az')
    expect(await azGate.status()).toBe('granted')

    expect(await azGate.withdrawHealth('az')).toEqual({ aiWithdrawn: true })
    expect(await azGate.hasHealthConsent()).toBe(false)
    expect(await azGate.status()).toBe('needed')
    const consents = createOnboardingRepository(db)
    expect(await consents.latestConsent('healthProcessing')).toMatchObject({ granted: false, version: '0.1-az', language: 'az', deviceId: sync.deviceId })
    expect(await consents.latestConsent(aiLoggingConsentPurpose)).toMatchObject({ granted: false, version: aiConsentVersionFor('az') })

    await azGate.answerHealth({ granted: true, market: 'az', language: 'az' })
    expect(await azGate.hasHealthConsent()).toBe(true)
    expect(await consents.latestConsent('healthProcessing')).toMatchObject({ granted: true, version: '0.1-az', language: 'az' })
    // Not restored: the next AI tap shows the AI screen again.
    expect(await azGate.status()).toBe('needed')

    // Withdrawing again while AI reading is off stores only the health "no".
    expect(await azGate.withdrawHealth('az')).toEqual({ aiWithdrawn: false })
  })

  it('bug A4: tells the app after a stored health grant or withdrawal, never after an AI decision or a failed write', async () => {
    const onHealthConsentChanged = jest.fn()
    const consents = createOnboardingRepository(db)
    let failsNext = false
    const failing = {
      ...consents,
      recordHealthDecision: async (input: Parameters<typeof consents.recordHealthDecision>[0]) => {
        if (failsNext) throw new Error('disk full')
        return consents.recordHealthDecision(input)
      },
    }
    const notifyingGate = createAiConsentGate({ openConsents: async () => failing, openSync: async () => sync, newId, now, onHealthConsentChanged })

    await notifyingGate.decide(true, 'en')
    expect(onHealthConsentChanged).not.toHaveBeenCalled()

    await notifyingGate.withdrawHealth('en')
    expect(onHealthConsentChanged).toHaveBeenCalledTimes(1)
    await notifyingGate.answerHealth({ granted: true, market: 'ww', language: 'en' })
    expect(onHealthConsentChanged).toHaveBeenCalledTimes(2)

    failsNext = true
    await expect(notifyingGate.answerHealth({ granted: true, market: 'ww', language: 'en' })).rejects.toThrow('disk full')
    expect(onHealthConsentChanged).toHaveBeenCalledTimes(2)
  })

  it('RF-127: "turn on" from Me or Snap after an old `-default` "yes" asks with the region\'s market and saves it; the old row stays', async () => {
    await db.run("UPDATE consents SET version = '2026-11-29-default' WHERE id = 'health'")
    await db.run("INSERT INTO user_settings (id, consent_market, updated_at) VALUES ('s', 'ww', '2026-11-30T09:00:00.000Z')")
    const ukGate = createAiConsentGate({ openConsents: async () => openOnboardingRepository(db), openSync: async () => sync, newId, now, region: 'GB' })
    expect(await ukGate.healthText()).toEqual({ market: 'uk', needsAppUpdate: false, reason: 'textChanged' })

    await ukGate.answerHealth({ granted: true, market: 'uk', language: 'en' })

    expect(await db.getAll("SELECT version, language, granted FROM consents WHERE purpose = 'healthProcessing' ORDER BY recorded_at")).toEqual([
      { version: '2026-11-29-default', language: null, granted: 1 },
      { version: '0.1-uk', language: 'en', granted: 1 },
    ])
    expect(await db.getFirst('SELECT consent_market FROM user_settings')).toEqual({ consent_market: 'uk' })
    expect(await ukGate.hasHealthConsent()).toBe(true)
    // The market and the answer both wait for the server.
    expect((await sync.outbox.pendingIds('user_settings')).size).toBe(1)
  })

  it('RF-127: turning health off in Me after a `-default` "yes" leaves the market to be chosen', async () => {
    await db.run("UPDATE consents SET version = '2026-11-29-default' WHERE id = 'health'")
    await db.run("INSERT INTO user_settings (id, consent_market, updated_at) VALUES ('s', 'ww', '2026-11-30T09:00:00.000Z')")
    const ukGate = createAiConsentGate({ openConsents: async () => openOnboardingRepository(db), openSync: async () => sync, newId, now, region: 'GB' })
    await ukGate.withdrawHealth('en')
    expect(await createOnboardingRepository(db).latestConsent('healthProcessing')).toMatchObject({ granted: false, version: '2026-11-29-default' })
    expect(await db.getFirst('SELECT consent_market FROM user_settings')).toEqual({ consent_market: 'ww' })
    expect(await ukGate.healthText()).toEqual({ market: 'uk', needsAppUpdate: false, reason: null })
  })

  it('RF-127: the saved market wins over the region, and an answer to another market\'s text is not stored', async () => {
    await db.run("INSERT INTO user_settings (id, consent_market, updated_at) VALUES ('s', 'az', '2026-11-30T09:00:00.000Z')")
    const ukGate = createAiConsentGate({ openConsents: async () => openOnboardingRepository(db), openSync: async () => sync, newId, now, region: 'GB' })
    expect(await ukGate.healthText()).toEqual({ market: 'az', needsAppUpdate: false, reason: 'countryChanged' })
    await expect(ukGate.answerHealth({ granted: true, market: 'uk', language: 'en' })).rejects.toThrow()
    expect(await db.getFirst('SELECT count(*) AS n FROM consents')).toEqual({ n: 1 })
  })

  it('the market comes from the region before one is saved: unknown is `ww`', async () => {
    expect(await gate.healthText()).toEqual({ market: 'ww', needsAppUpdate: false, reason: 'textChanged' })
  })

  it('still stores the decision when sync cannot open (pushed by a later sync)', async () => {
    const withoutSync = createAiConsentGate({
      openConsents: async () => createOnboardingRepository(db),
      openSync: async () => {
        throw new Error('no sync')
      },
      newId,
      now,
    })
    await withoutSync.decide(true, 'en')
    expect(await withoutSync.status()).toBe('granted')
    await expect(withoutSync.beforeRead()).resolves.toBeUndefined()
  })
})
