import { createHash, randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import {
  AccountDataError,
  type AccountDeletionServer,
  createPrivacyDeletionServices,
  createSupabaseAccountServer,
  deleteAccount,
  type DeleteAccountDeps,
  deleteAccountOnServerResult,
  finishAccountDeletionOnStart,
  keepAccount,
  type RefreshSession,
  hasPendingAccountDeletion,
  pendingAccountDeletion,
} from './accountData'
import {
  type AccountDeletionDecision,
  type AccountDeletionSituation,
  base64UrlEncode,
  createDeletionReceipt,
  createKeyValueDeletionReceiptStore,
  decideAccountDeletion,
  deletionReceiptHash,
  type DeletionReceiptCrypto,
  deletionReceiptSettledMs,
  deletionReceiptStorageKey,
  type DeletionReceiptStore,
  isDeletionReceipt,
  parseStoredDeletionReceipt,
  type StoredDeletionReceipt,
} from './deletionReceipt'

// Architecture 5.4.1 (Hirao): the account-deletion receipt, the status check and the phone decision table.

const nodeCrypto: DeletionReceiptCrypto = {
  randomBytes: (length) => new Uint8Array(randomBytes(length)),
  sha256: async (data) => new Uint8Array(createHash('sha256').update(data).digest()),
}
const sha256Hex = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex')

const owner = '11111111-1111-1111-1111-111111111111'
const now = new Date('2026-12-01T10:00:00.000Z')

describe('the receipt', () => {
  it('is 32 random bytes as base64url without padding: 43 characters', async () => {
    for (let run = 0; run < 50; run += 1) {
      const bytes = new Uint8Array(randomBytes(32))
      const receipt = await createDeletionReceipt({ ...nodeCrypto, randomBytes: () => bytes })
      expect(receipt).toBe(Buffer.from(bytes).toString('base64url'))
      expect(receipt).toHaveLength(43)
      expect(isDeletionReceipt(receipt)).toBe(true)
    }
  })

  it('base64url matches Node for every length, padding left out', () => {
    for (let length = 0; length < 40; length += 1) {
      const bytes = new Uint8Array(randomBytes(length))
      expect(base64UrlEncode(bytes)).toBe(Buffer.from(bytes).toString('base64url'))
    }
  })

  it('refuses a random source that returns the wrong number of bytes', async () => {
    await expect(createDeletionReceipt({ ...nodeCrypto, randomBytes: () => new Uint8Array(16) })).rejects.toThrow()
  })

  it('hashes as lowercase hex SHA-256 of the UTF-8 receipt, the same as the server (Deno test vector "abc")', async () => {
    expect(await deletionReceiptHash('abc', nodeCrypto)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    const receipt = await createDeletionReceipt(nodeCrypto)
    expect(await deletionReceiptHash(receipt, nodeCrypto)).toBe(sha256Hex(receipt))
  })

  it('is kept under its key in a key-value secure store and read back; malformed values read as none', async () => {
    const items = new Map<string, string>()
    const store = createKeyValueDeletionReceiptStore({
      getItem: async (key) => items.get(key) ?? null,
      setItem: async (key, value) => void items.set(key, value),
      removeItem: async (key) => void items.delete(key),
    })
    const stored = { receipt: await createDeletionReceipt(nodeCrypto), userId: owner, createdAt: now.toISOString() }
    expect(await store.read()).toBeNull()
    await store.save(stored)
    expect([...items.keys()]).toEqual([deletionReceiptStorageKey])
    expect(await store.read()).toEqual(stored)
    await store.remove()
    expect(await store.read()).toBeNull()

    for (const bad of ['not json', '{}', JSON.stringify({ ...stored, receipt: 'short' }), JSON.stringify({ ...stored, userId: '' }), 'null']) {
      expect(parseStoredDeletionReceipt(bad)).toBeNull()
    }
  })
})

describe('decideAccountDeletion: every row of the phone decision table (W9; Dr. Fatima ruling 7.4 E)', () => {
  const status = (trigger: 'retry' | 'appStart', answer: 'deleted' | 'pending' | 'notFound' | 'noAnswer', settled: boolean) =>
    ({ kind: 'statusAnswered', trigger, answer, settled }) as const
  const session = (trigger: 'retry' | 'appStart', result: 'refreshed' | 'refused' | 'noSession' | 'noAnswer') =>
    ({ kind: 'sessionChecked', trigger, session: result }) as const
  const rows: [string, AccountDeletionSituation, AccountDeletionDecision][] = [
    ['first Delete, receipt write or registration fails: nothing sent', { kind: 'receiptSaveFailed' }, 'failed'],
    ['first Delete, 200 deleted', { kind: 'deleteAnswered', attempt: 'first', answer: 'deleted' }, 'wipe'],
    ['first Delete, 503 or 4xx other than 401', { kind: 'deleteAnswered', attempt: 'first', answer: 'failed' }, 'failed'],
    ['first Delete, no answer', { kind: 'deleteAnswered', attempt: 'first', answer: 'noAnswer' }, 'unknown'],
    ['first Delete, 401: refused before anything ran (E23)', { kind: 'deleteAnswered', attempt: 'first', answer: 'unauthorized' }, 'failed'],
    ['retry, pending, then 200', { kind: 'deleteAnswered', attempt: 'retry', answer: 'deleted' }, 'wipe'],
    ['retry, pending, then 503 or 4xx', { kind: 'deleteAnswered', attempt: 'retry', answer: 'failed' }, 'failed'],
    ['retry, pending, then no answer', { kind: 'deleteAnswered', attempt: 'retry', answer: 'noAnswer' }, 'unknown'],
    ['retry, pending, then 401: never failed', { kind: 'deleteAnswered', attempt: 'retry', answer: 'unauthorized' }, 'unknown'],
    ['retry, status deleted', status('retry', 'deleted', false), 'wipe'],
    ['retry, status deleted, old receipt', status('retry', 'deleted', true), 'wipe'],
    ['retry, status not_found: check the session first (C2)', status('retry', 'notFound', false), 'checkSession'],
    ['retry, status not_found, old receipt (purged): check the session first', status('retry', 'notFound', true), 'checkSession'],
    ['retry, status pending: send again with the same receipt', status('retry', 'pending', false), 'sendDelete'],
    ['retry, status pending, old receipt: send again', status('retry', 'pending', true), 'sendDelete'],
    ['retry, status no answer or 5xx', status('retry', 'noAnswer', false), 'unknown'],
    ['retry, status no answer, old receipt', status('retry', 'noAnswer', true), 'unknown'],
    ['app start, status deleted', status('appStart', 'deleted', false), 'wipe'],
    ['app start, status deleted, old receipt', status('appStart', 'deleted', true), 'wipe'],
    ['app start, status not_found: check the session first (C2)', status('appStart', 'notFound', false), 'checkSession'],
    ['app start, status not_found, old receipt (purged): check the session first', status('appStart', 'notFound', true), 'checkSession'],
    ['app start, status pending, young receipt: may still run', status('appStart', 'pending', false), 'nothing'],
    ['app start, status pending, old receipt: account there, show unknown again', status('appStart', 'pending', true), 'stillPending'],
    ['app start, status no answer', status('appStart', 'noAnswer', false), 'nothing'],
    ['app start, status no answer, old receipt', status('appStart', 'noAnswer', true), 'nothing'],
    ['retry, not_found, the refresh works: the account exists, register again and send', session('retry', 'refreshed'), 'registerAndSend'],
    ['retry, not_found, the refresh is refused: the account is gone', session('retry', 'refused'), 'wipe'],
    ['retry, not_found, no session: the account is gone', session('retry', 'noSession'), 'wipe'],
    ['retry, not_found, the refresh got no answer', session('retry', 'noAnswer'), 'unknown'],
    ['app start, not_found, the refresh works: show unknown again, never wipe', session('appStart', 'refreshed'), 'stillPending'],
    ['app start, not_found, the refresh is refused', session('appStart', 'refused'), 'wipe'],
    ['app start, not_found, no session', session('appStart', 'noSession'), 'wipe'],
    ['app start, not_found, the refresh got no answer', session('appStart', 'noAnswer'), 'nothing'],
  ]

  it.each(rows)('%s', (_name, situation, decision) => {
    expect(decideAccountDeletion(situation)).toBe(decision)
  })

  it('covers every situation there is', () => {
    const all: AccountDeletionSituation[] = [
      { kind: 'receiptSaveFailed' },
      ...(['first', 'retry'] as const).flatMap((attempt) =>
        (['deleted', 'unauthorized', 'failed', 'noAnswer'] as const).map((answer) => ({ kind: 'deleteAnswered' as const, attempt, answer })),
      ),
      ...(['retry', 'appStart'] as const).flatMap((trigger) =>
        (['deleted', 'pending', 'notFound', 'noAnswer'] as const).flatMap((answer) => [false, true].map((settled) => status(trigger, answer, settled))),
      ),
      ...(['retry', 'appStart'] as const).flatMap((trigger) =>
        (['refreshed', 'refused', 'noSession', 'noAnswer'] as const).map((result) => session(trigger, result)),
      ),
    ]
    expect(all).toHaveLength(rows.length)
    const key = (situation: AccountDeletionSituation) => JSON.stringify(Object.entries(situation).sort())
    for (const situation of all) expect(rows.some(([, row]) => key(row) === key(situation))).toBe(true)
  })

  it('"failed" (the "nothing was changed" copy) only where nothing can have been deleted', () => {
    for (const [, situation, decision] of rows) {
      if (decision !== 'failed') continue
      const safe =
        situation.kind === 'receiptSaveFailed' ||
        (situation.kind === 'deleteAnswered' && (situation.answer === 'failed' || (situation.answer === 'unauthorized' && situation.attempt === 'first')))
      expect(safe).toBe(true)
    }
  })

  it('never keeps the data silently: an old pending is shown again, and no answer is never final (ruling 7.4 E)', () => {
    for (const [, situation, decision] of rows) {
      if (situation.kind !== 'statusAnswered' || situation.trigger !== 'appStart') continue
      if (situation.answer === 'pending' && situation.settled) expect(decision).toBe('stillPending')
      if (situation.answer === 'deleted') expect(decision).toBe('wipe')
      if (situation.answer === 'notFound') expect(decision).toBe('checkSession')
    }
  })

  it('a session refresh that works never leads to a wipe (C2)', () => {
    for (const [, situation, decision] of rows) {
      if (situation.kind === 'sessionChecked' && situation.session === 'refreshed') expect(decision).not.toBe('wipe')
    }
  })
})

// A server with the 5.4.1 rules plus ruling 7.4 E: a receipt hash is registered with the live account before the delete;
// a deletion records it and removes the account's registrations; the status answers by receipt, with no session.
const fakeServer = () => {
  const recorded = new Set<string>()
  const registered = new Set<string>()
  const calls: string[] = []
  const control = {
    registerAnswer: 'ok' as 'ok' | 401 | 503 | 'offline' | 'cap',
    cancelAnswer: 'ok' as 'ok' | 401,
    deleteAnswer: 'ok' as 'ok' | 'noAnswerAfterDeleting' | 'noAnswer' | 401 | 503 | 400,
    statusAnswer: 'byReceipt' as 'byReceipt' | 'noAnswer' | 'never',
    deleted: false,
  }
  const deleteData = () => {
    control.deleted = true
    registered.clear()
  }
  const server: AccountDeletionServer = {
    registerDeletion: async (receiptHash) => {
      calls.push(`register:${receiptHash}`)
      const answer = control.registerAnswer
      if (answer === 401) throw new AccountDataError('auth')
      if (answer === 503) throw new AccountDataError('server')
      if (answer === 'offline') throw new AccountDataError('offline')
      if (answer === 'cap') throw new AccountDataError('cap')
      registered.add(receiptHash)
    },
    cancelDeletion: async (receiptHash) => {
      calls.push(`cancel:${receiptHash}`)
      if (control.cancelAnswer === 401) throw new AccountDataError('auth')
      registered.delete(receiptHash)
    },
    deleteAccount: async ({ appleAuthorizationCode, receiptHash }) => {
      calls.push(`delete:${receiptHash ?? 'none'}${appleAuthorizationCode ? `:${appleAuthorizationCode}` : ''}`)
      const answer = control.deleteAnswer
      if (answer === 401) throw new AccountDataError('auth')
      if (answer === 503 || answer === 400) throw new AccountDataError('server')
      if (answer === 'noAnswer') throw new AccountDataError('offline')
      deleteData()
      if (receiptHash) recorded.add(receiptHash)
      if (answer === 'noAnswerAfterDeleting') throw new AccountDataError('offline')
      return { pending: [] }
    },
    deletionStatus: async (receipt) => {
      calls.push('status')
      if (control.statusAnswer === 'never') return new Promise(() => undefined)
      if (control.statusAnswer === 'noAnswer') throw new AccountDataError('unanswered')
      const hash = sha256Hex(receipt)
      if (recorded.has(hash)) return 'deleted'
      return registered.has(hash) ? 'pending' : 'not_found'
    },
  }
  return {
    server,
    recorded,
    registered,
    calls,
    control,
    /** The daily job, a year on: the receipt rows go. */
    purgeReceipts: () => recorded.clear(),
    /** Another phone deleted the account (without this phone's receipt). */
    deletedElsewhere: deleteData,
  }
}

// The one session refresh (C2). Default in the helpers: no session on the phone.
const refresh = (answer: 'refreshed' | 'refreshedOther' | 'refused' | 'noSession' | 'throws' | 'never' = 'noSession'): RefreshSession => async () => {
  if (answer === 'refreshed') return { status: 'refreshed', userId: owner }
  if (answer === 'refreshedOther') return { status: 'refreshed', userId: '22222222-2222-2222-2222-222222222222' }
  if (answer === 'throws') throw new TypeError('network')
  if (answer === 'never') return new Promise(() => undefined)
  return { status: answer }
}

const memoryReceipts = (initial: StoredDeletionReceipt | null = null, options: { failSave?: boolean } = {}) => {
  let stored = initial
  const events: string[] = []
  const store: DeletionReceiptStore = {
    read: async () => stored,
    save: async (receipt) => {
      events.push('save')
      if (options.failSave) throw new Error('keychain unavailable')
      stored = receipt
    },
    remove: async () => {
      events.push('remove')
      stored = null
    },
  }
  return { store, events, current: () => stored }
}

// A stored receipt was registered with the live account before its delete went out (the flow always does that).
const setup = (
  options: {
    stored?: StoredDeletionReceipt | null
    failSave?: boolean
    owner?: string | null
    online?: boolean
    unregistered?: boolean
    session?: Parameters<typeof refresh>[0]
  } = {},
) => {
  const backend = fakeServer()
  if (options.stored && !options.unregistered) backend.registered.add(sha256Hex(options.stored.receipt))
  const receipts = memoryReceipts(options.stored ?? null, { failSave: options.failSave })
  const order: string[] = []
  const deps: DeleteAccountDeps = {
    server: {
      registerDeletion: (receiptHash) => {
        order.push('register')
        return backend.server.registerDeletion(receiptHash)
      },
      cancelDeletion: (receiptHash) => backend.server.cancelDeletion(receiptHash),
      deleteAccount: (input) => {
        order.push('invoke')
        return backend.server.deleteAccount(input)
      },
      deletionStatus: (receipt) => {
        order.push('status')
        return backend.server.deletionStatus(receipt)
      },
    },
    isOnline: async () => options.online ?? true,
    wipe: async () => void order.push('wipe'),
    receipts: {
      store: {
        read: receipts.store.read,
        save: async (receipt) => {
          order.push('save')
          await receipts.store.save(receipt)
        },
        remove: async () => {
          order.push('remove')
          await receipts.store.remove()
        },
      },
      crypto: nodeCrypto,
      owner: options.owner === undefined ? owner : options.owner,
      now: () => now,
      refreshSession: refresh(options.session),
    },
  }
  return { deps, backend, receipts, order }
}

const storedFor = async (userId = owner): Promise<StoredDeletionReceipt> => ({
  receipt: await createDeletionReceipt(nodeCrypto),
  userId,
  createdAt: '2026-12-01T08:00:00.000Z',
})

describe('deleteAccount with the receipt: first "Delete"', () => {
  it('saves the receipt, registers its SHA-256, then sends the request, wipes, then removes the receipt', async () => {
    const { deps, backend, receipts, order } = setup()
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['save', 'register', 'invoke', 'wipe', 'remove'])
    expect(receipts.current()).toBeNull()
    expect(backend.recorded.size).toBe(1)
    expect(receipts.events).toEqual(['save', 'remove'])
  })

  it('the request carries the SHA-256 of exactly the receipt that was saved, for this account', async () => {
    const { deps, backend, receipts } = setup()
    backend.control.deleteAnswer = 'noAnswer'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    const saved = receipts.current()
    expect(saved).toMatchObject({ userId: owner, createdAt: now.toISOString() })
    const hash = sha256Hex(saved?.receipt ?? '')
    expect(backend.calls).toEqual([`register:${hash}`, `delete:${hash}`])
  })

  it('a failed registration means no delete request, the receipt goes, and nothing was changed (true)', async () => {
    for (const [answer, result] of [
      [401, { status: 'failed', reason: 'auth' }],
      [503, { status: 'failed', reason: 'server' }],
      ['offline', { status: 'offline' }],
    ] as const) {
      const { deps, backend, receipts, order } = setup()
      backend.control.registerAnswer = answer
      expect(await deleteAccount(deps)).toEqual(result)
      expect(order).toEqual(['save', 'register', 'remove'])
      expect(backend.calls.filter((call) => call.startsWith('delete'))).toEqual([])
      expect(receipts.current()).toBeNull()
    }
  })

  it('a failed save means no request and "failed" (true: nothing was sent)', async () => {
    const { deps, backend, order } = setup({ failSave: true })
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'receipt' })
    expect(backend.calls).toEqual([])
    expect(order).toEqual(['save'])
  })

  it('503 or another 4xx: failed (step 1 rolled back), the receipt goes, nothing wiped', async () => {
    for (const answer of [503, 400] as const) {
      const { deps, backend, receipts, order } = setup()
      backend.control.deleteAnswer = answer
      expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'server' })
      expect(order).not.toContain('wipe')
      expect(receipts.current()).toBeNull()
    }
  })

  it('401 on the first request: failed with reason auth, nothing wiped', async () => {
    const { deps, backend, order } = setup()
    backend.control.deleteAnswer = 401
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'auth' })
    expect(order).not.toContain('wipe')
  })

  it('no answer: unknown, and the receipt stays for "Try again" and the next start', async () => {
    const { deps, backend, receipts, order } = setup()
    backend.control.deleteAnswer = 'noAnswerAfterDeleting'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    expect(receipts.current()).not.toBeNull()
    expect(order).not.toContain('wipe')
  })

  it('offline before anything is sent: offline, no receipt made', async () => {
    const { deps, receipts, order } = setup({ online: false })
    expect(await deleteAccount(deps)).toEqual({ status: 'offline' })
    expect(order).toEqual([])
    expect(receipts.current()).toBeNull()
  })

  it('the Apple sheet closed: cancelled, no receipt saved; with a code, the code is sent with the hash', async () => {
    const cancelled = setup()
    expect(await deleteAccount({ ...cancelled.deps, appleReauthorize: async () => null })).toEqual({ status: 'cancelled' })
    expect(cancelled.order).toEqual([])

    const apple = setup()
    await deleteAccount({ ...apple.deps, appleReauthorize: async () => 'apple-code' })
    expect(apple.backend.calls[1]).toMatch(/^delete:[0-9a-f]{64}:apple-code$/)
  })
})

describe('deleteAccount with the receipt: "Try again"', () => {
  it('status deleted: wipe without calling delete-account', async () => {
    const { deps, backend, order } = setup({ stored: await storedFor() })
    const stored = (await deps.receipts?.store.read()) as StoredDeletionReceipt
    backend.recorded.add(sha256Hex(stored.receipt))
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['status', 'wipe', 'remove'])
  })

  it('status pending (the account is there): delete-account again with the same receipt hash, no new registration', async () => {
    const stored = await storedFor()
    const { deps, backend, order } = setup({ stored })
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['status', 'invoke', 'wipe', 'remove'])
    expect(backend.calls).toEqual(['status', `delete:${sha256Hex(stored.receipt)}`])
  })

  it('status pending, then 401: unknown with signInToFinish, never failed; the receipt is kept', async () => {
    const { deps, backend, receipts, order } = setup({ stored: await storedFor() })
    backend.control.deleteAnswer = 401
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown', signInToFinish: true })
    expect(order).not.toContain('wipe')
    expect(receipts.current()).not.toBeNull()
  })

  it('status pending, then 503: failed (true), and the receipt goes', async () => {
    const { deps, backend, receipts } = setup({ stored: await storedFor() })
    backend.control.deleteAnswer = 503
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'server' })
    expect(receipts.current()).toBeNull()
  })

  it('status without an answer: unknown stays, delete-account is not called', async () => {
    const { deps, backend, order } = setup({ stored: await storedFor() })
    backend.control.statusAnswer = 'noAnswer'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    expect(order).toEqual(['status'])
  })

  it('offline with a receipt stored: unknown (the earlier request may have run), no calls', async () => {
    const { deps, order } = setup({ stored: await storedFor(), online: false })
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    expect(order).toEqual([])
  })

  it('E21: unknown, then "Try again" an hour later when delete-account only answers 401: the status ends it in the wipe', async () => {
    const { deps, backend, order } = setup()
    backend.control.deleteAnswer = 'noAnswerAfterDeleting'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    // An hour later: the token expired and the auth user is gone; delete-account answers 401 from now on.
    backend.control.deleteAnswer = 401
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['save', 'register', 'invoke', 'status', 'wipe', 'remove'])
  })

  it('status not_found (the account is gone: its receipt purged, or deleted by another phone): wipe, no delete-account', async () => {
    for (const how of ['purged', 'elsewhere'] as const) {
      const { deps, backend, order } = setup()
      backend.control.deleteAnswer = 'noAnswerAfterDeleting'
      expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
      if (how === 'purged') backend.purgeReceipts()
      else {
        backend.recorded.clear()
        backend.deletedElsewhere()
      }
      expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
      expect(order).toEqual(['save', 'register', 'invoke', 'status', 'wipe', 'remove'])
    }
  })

  it('a receipt for another account is removed without a call, and a new first attempt runs', async () => {
    const other = await storedFor('22222222-2222-2222-2222-222222222222')
    const { deps, backend, receipts, order } = setup({ stored: other })
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['remove', 'save', 'register', 'invoke', 'wipe', 'remove'])
    expect(backend.calls).not.toContain('status')
    expect(receipts.current()).toBeNull()
  })
})

describe('"no account" must mean no account (E23)', () => {
  it('a bound owner without a server is failed (auth), never a noAccount wipe', async () => {
    const { deps, order } = setup()
    expect(await deleteAccount({ ...deps, server: null })).toEqual({ status: 'failed', reason: 'auth' })
    expect(order).toEqual([])
  })

  it('no owner and no server (phone-only beta): the wipe only', async () => {
    const { deps, order } = setup({ owner: null })
    expect(await deleteAccount({ ...deps, server: null })).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['wipe', 'remove'])
  })

  it('a server but no account to bind the receipt to: failed (auth), nothing sent', async () => {
    const { deps, order } = setup({ owner: null })
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'auth' })
    expect(order).toEqual([])
  })

  it('deleteAccountOnServer (the app wipes itself): unknown passes through, and the receipt is left for the app to remove', async () => {
    const lost = setup()
    lost.backend.control.deleteAnswer = 'noAnswer'
    const services = (deps: DeleteAccountDeps) =>
      createPrivacyDeletionServices({ health: { local: null as never, server: null, now: () => now }, account: deps })
    expect(await services(lost.deps).deleteAccountOnServer()).toBe('unknown')

    const done = setup()
    expect(await services(done.deps).deleteAccountOnServer()).toBe('deleted')
    expect(done.receipts.current()).not.toBeNull()
    expect(done.order).toEqual(['save', 'register', 'invoke'])

    const bound = setup()
    await expect(services({ ...bound.deps, server: null }).deleteAccountOnServer()).rejects.toMatchObject({ kind: 'auth' })
    const phoneOnly = setup({ owner: null })
    expect(await services({ ...phoneOnly.deps, server: null }).deleteAccountOnServer()).toBe('noAccount')
    const unsaved = setup({ failSave: true })
    await expect(services(unsaved.deps).deleteAccountOnServer()).rejects.toMatchObject({ kind: 'receipt' })
  })
})

describe('finishAccountDeletionOnStart (E22)', () => {
  // storedFor() dates the receipt 08:00; by default the start runs 30 minutes later (not settled yet).
  const start = async (
    options: {
      stored?: StoredDeletionReceipt | null
      owner?: string | null
      recorded?: boolean
      status?: 'byReceipt' | 'noAnswer' | 'never'
      noServer?: boolean
      at?: string
      session?: Parameters<typeof refresh>[0]
    } = {},
  ) => {
    const backend = fakeServer()
    backend.control.statusAnswer = options.status ?? 'byReceipt'
    const receipts = memoryReceipts(options.stored === undefined ? await storedFor() : options.stored)
    const hash = sha256Hex(receipts.current()?.receipt ?? '')
    if (options.recorded) backend.recorded.add(hash)
    else backend.registered.add(hash)
    const order: string[] = []
    const result = await finishAccountDeletionOnStart({
      server: options.noServer ? null : backend.server,
      receipts: {
        store: { ...receipts.store, remove: async () => void order.push('remove') },
        owner: options.owner === undefined ? owner : options.owner,
        refreshSession: refresh(options.session),
      },
      wipe: async () => void order.push('wipe'),
      now: () => new Date(options.at ?? '2026-12-01T08:30:00.000Z'),
      timeoutMs: 20,
    })
    return { result, order, calls: backend.calls }
  }

  it('no receipt: nothing to do', async () => {
    expect(await start({ stored: null })).toEqual({ result: 'noReceipt', order: [], calls: [] })
  })

  it('status deleted with a matching owner: wipe, then remove the receipt', async () => {
    expect(await start({ recorded: true })).toEqual({ result: 'deleted', order: ['wipe', 'remove'], calls: ['status'] })
  })

  it('a receipt for another account, or a database with no owner, is dropped without a call', async () => {
    const other = await storedFor('22222222-2222-2222-2222-222222222222')
    expect(await start({ stored: other, recorded: true })).toEqual({ result: 'droppedOtherAccount', order: ['remove'], calls: [] })
    expect(await start({ owner: null, recorded: true })).toEqual({ result: 'droppedOtherAccount', order: ['remove'], calls: [] })
  })

  it('pending for a young receipt, no answer, a time-out or no server: start as normal, nothing deleted', async () => {
    expect(await start()).toEqual({ result: 'notDeleted', order: [], calls: ['status'] })
    expect(await start({ status: 'noAnswer' })).toEqual({ result: 'notDeleted', order: [], calls: ['status'] })
    expect(await start({ status: 'never' })).toEqual({ result: 'notDeleted', order: [], calls: ['status'] })
    expect(await start({ noServer: true, recorded: true })).toEqual({ result: 'notDeleted', order: [], calls: [] })
  })
})

describe('finishAccountDeletionOnStart: a purged or old receipt (Dr. Fatima ruling 7.4 E)', () => {
  const createdAt = '2026-12-01T08:00:00.000Z'
  const after = (ms: number) => new Date(Date.parse(createdAt) + ms)
  const year = 366 * 24 * deletionReceiptSettledMs
  const check = async (options: {
    at: Date
    server: 'deleted' | 'purged' | 'deletedElsewhere' | 'accountThere'
    createdAt?: string
    status?: 'byReceipt' | 'noAnswer' | 'never'
    noServer?: boolean
    session?: Parameters<typeof refresh>[0]
  }) => {
    const backend = fakeServer()
    backend.control.statusAnswer = options.status ?? 'byReceipt'
    const receipts = memoryReceipts({ ...(await storedFor()), createdAt: options.createdAt ?? createdAt })
    const hash = sha256Hex(receipts.current()?.receipt ?? '')
    backend.registered.add(hash)
    if (options.server !== 'accountThere') {
      backend.deletedElsewhere()
      if (options.server === 'deleted') backend.recorded.add(hash)
    }
    const order: string[] = []
    const result = await finishAccountDeletionOnStart({
      server: options.noServer ? null : backend.server,
      receipts: { store: receipts.store, owner, refreshSession: refresh(options.session) },
      wipe: async () => void order.push('wipe'),
      now: () => options.at,
      timeoutMs: 20,
    })
    return { result, order, calls: backend.calls, kept: receipts.current() !== null, events: receipts.events }
  }

  it('the 1-hour limit is one hour', () => {
    expect(deletionReceiptSettledMs).toBe(60 * 60 * 1000)
  })

  it('a purged receipt, account gone: wipe, then the receipt goes; the app shows deletedNotice once', async () => {
    expect(await check({ at: after(year), server: 'purged' })).toEqual({
      result: 'deleted',
      order: ['wipe'],
      calls: ['status'],
      kept: false,
      events: ['remove'],
    })
  })

  it('the account deleted by another phone (this receipt never recorded): wipe as well, at any age', async () => {
    for (const age of [0, 30 * 60 * 1000, year]) {
      expect(await check({ at: after(age), server: 'deletedElsewhere' })).toMatchObject({ result: 'deleted', order: ['wipe'], kept: false })
    }
  })

  it('an old receipt, account still there (the delete never ran): stillPending, data and receipt kept, never silently', async () => {
    for (const age of [deletionReceiptSettledMs + 1, year]) {
      expect(await check({ at: after(age), server: 'accountThere' })).toEqual({
        result: 'stillPending',
        order: [],
        calls: ['status'],
        kept: true,
        events: [],
      })
    }
  })

  it('a receipt of 1 hour or less, account still there: notDeleted (the request may still be running), kept', async () => {
    for (const age of [0, 1, 30 * 60 * 1000, deletionReceiptSettledMs]) {
      expect(await check({ at: after(age), server: 'accountThere' })).toEqual({
        result: 'notDeleted',
        order: [],
        calls: ['status'],
        kept: true,
        events: [],
      })
    }
  })

  it('offline (no server), no answer or a time-out: notDeleted, the receipt kept, however old', async () => {
    for (const server of ['purged', 'accountThere'] as const) {
      expect(await check({ at: after(year), server, status: 'noAnswer' })).toMatchObject({ result: 'notDeleted', kept: true, events: [] })
      expect(await check({ at: after(year), server, status: 'never' })).toMatchObject({ result: 'notDeleted', kept: true, events: [] })
      expect(await check({ at: after(year), server, noServer: true })).toMatchObject({ result: 'notDeleted', kept: true, calls: [] })
    }
  })

  it('an unreadable creation time, or one in the future (the clock moved back): pending is not final', async () => {
    expect(await check({ at: after(year), server: 'accountThere', createdAt: 'yesterday' })).toMatchObject({ result: 'notDeleted', kept: true })
    expect(await check({ at: after(-deletionReceiptSettledMs - 1), server: 'accountThere' })).toMatchObject({ result: 'notDeleted', kept: true })
  })

  it('after stillPending the delete is still pending: the screen opens at unknown and "Try again" finishes it', async () => {
    const backend = fakeServer()
    const stored = { ...(await storedFor()), createdAt }
    const receipts = memoryReceipts(stored)
    backend.registered.add(sha256Hex(stored.receipt))
    const later = after(2 * deletionReceiptSettledMs)
    expect(
      await finishAccountDeletionOnStart({ server: backend.server, receipts: { store: receipts.store, owner, refreshSession: refresh() }, wipe: async () => undefined, now: () => later }),
    ).toBe('stillPending')
    expect(await hasPendingAccountDeletion({ store: receipts.store, owner })).toBe(true)
    const wiped: string[] = []
    expect(
      await deleteAccount({
        server: backend.server,
        isOnline: async () => true,
        wipe: async () => void wiped.push('wipe'),
        receipts: { store: receipts.store, crypto: nodeCrypto, owner, now: () => later, refreshSession: refresh() },
      }),
    ).toEqual({ status: 'deleted', serverPending: [] })
    expect(backend.calls).toEqual(['status', 'status', `delete:${sha256Hex(stored.receipt)}`])
    expect(wiped).toEqual(['wipe'])
    expect(receipts.current()).toBeNull()
  })
})

describe('hasPendingAccountDeletion (architecture 5.4.2: the stored receipt is the pending-delete marker)', () => {
  it('no receipt: not pending', async () => {
    const receipts = memoryReceipts(null)
    expect(await hasPendingAccountDeletion({ store: receipts.store, owner })).toBe(false)
    expect(receipts.events).toEqual([])
  })

  it('a receipt for this owner: pending, and the receipt is kept', async () => {
    const receipts = memoryReceipts(await storedFor())
    expect(await hasPendingAccountDeletion({ store: receipts.store, owner })).toBe(true)
    expect(receipts.current()).not.toBeNull()
    expect(receipts.events).toEqual([])
  })

  it('a receipt for another account, or a database with no owner: not pending, and the receipt is removed', async () => {
    const other = memoryReceipts(await storedFor('22222222-2222-2222-2222-222222222222'))
    expect(await hasPendingAccountDeletion({ store: other.store, owner })).toBe(false)
    expect(other.current()).toBeNull()
    const noOwner = memoryReceipts(await storedFor())
    expect(await hasPendingAccountDeletion({ store: noOwner.store, owner: null })).toBe(false)
    expect(noOwner.current()).toBeNull()
  })

  it('a failed read: not pending, nothing removed', async () => {
    const remove = vi.fn(async () => undefined)
    const store: DeletionReceiptStore = {
      read: async () => {
        throw new Error('keychain locked')
      },
      save: async () => undefined,
      remove,
    }
    expect(await hasPendingAccountDeletion({ store, owner })).toBe(false)
    expect(remove).not.toHaveBeenCalled()
  })

  it('follows the delete: pending after unknown, not pending after failed or deleted', async () => {
    const unknown = setup()
    unknown.backend.control.deleteAnswer = 'noAnswer'
    expect(await deleteAccount(unknown.deps)).toEqual({ status: 'unknown' })
    expect(await hasPendingAccountDeletion({ store: unknown.receipts.store, owner })).toBe(true)

    const failed = setup()
    failed.backend.control.deleteAnswer = 503
    expect(await deleteAccount(failed.deps)).toMatchObject({ status: 'failed' })
    expect(await hasPendingAccountDeletion({ store: failed.receipts.store, owner })).toBe(false)

    const deleted = setup()
    expect(await deleteAccount(deleted.deps)).toMatchObject({ status: 'deleted' })
    expect(await hasPendingAccountDeletion({ store: deleted.receipts.store, owner })).toBe(false)
  })

  it('makes no network call', async () => {
    const backend = fakeServer()
    const receipts = memoryReceipts(await storedFor())
    await hasPendingAccountDeletion({ store: receipts.store, owner })
    expect(backend.calls).toEqual([])
  })
})

describe('pendingAccountDeletion (Hirao, #163: hide "Keep my account" in the first hour)', () => {
  const aged = async (ageMs: number, userId = owner) => ({
    ...(await storedFor(userId)),
    createdAt: new Date(now.getTime() - ageMs).toISOString(),
  })
  const pendingFor = (store: DeletionReceiptStore, forOwner: string | null = owner) =>
    pendingAccountDeletion({ store, owner: forOwner, now: () => now })

  it('no receipt: none', async () => {
    const receipts = memoryReceipts(null)
    expect(await pendingFor(receipts.store)).toBe('none')
    expect(receipts.events).toEqual([])
  })

  it('a receipt of 1 hour or less: young (the boundary itself is young, as in the start check)', async () => {
    for (const ageMs of [0, 5 * 60 * 1000, deletionReceiptSettledMs]) {
      const receipts = memoryReceipts(await aged(ageMs))
      expect(await pendingFor(receipts.store)).toBe('young')
      expect(receipts.events).toEqual([])
    }
  })

  it('a receipt older than 1 hour: settled, and the receipt is kept', async () => {
    const receipts = memoryReceipts(await aged(deletionReceiptSettledMs + 1))
    expect(await pendingFor(receipts.store)).toBe('settled')
    expect(receipts.current()).not.toBeNull()
    expect(receipts.events).toEqual([])
  })

  it('an unreadable createdAt, or one in the future (the clock moved back): young, never settled', async () => {
    for (const createdAt of ['not a date', new Date(now.getTime() + 60_000).toISOString()]) {
      const receipts = memoryReceipts({ ...(await storedFor()), createdAt })
      expect(await pendingFor(receipts.store)).toBe('young')
    }
  })

  it('agrees with keepAccount: settled is exactly when Keep my account can cancel a pending delete', async () => {
    for (const [ageMs, expected] of [
      [5 * 60 * 1000, 'unknown'],
      [deletionReceiptSettledMs + 1, 'cancelled'],
    ] as const) {
      const stored = await aged(ageMs)
      const backend = fakeServer()
      backend.registered.add(sha256Hex(stored.receipt))
      const receipts = memoryReceipts(stored)
      expect(await pendingFor(receipts.store)).toBe(expected === 'cancelled' ? 'settled' : 'young')
      const kept = await keepAccount({
        server: backend.server,
        receipts: { store: receipts.store, owner, crypto: nodeCrypto, refreshSession: refresh(), now: () => now },
        isOnline: async () => true,
        wipe: async () => undefined,
      })
      expect(kept).toBe(expected)
    }
  })

  it('a receipt for another account, or no owner: none, and the receipt is removed; a failed read: none', async () => {
    const other = memoryReceipts(await aged(2 * deletionReceiptSettledMs, '22222222-2222-2222-2222-222222222222'))
    expect(await pendingFor(other.store)).toBe('none')
    expect(other.current()).toBeNull()
    const noOwner = memoryReceipts(await aged(2 * deletionReceiptSettledMs))
    expect(await pendingFor(noOwner.store, null)).toBe('none')
    const failing: DeletionReceiptStore = {
      read: async () => {
        throw new Error('keychain locked')
      },
      save: async () => undefined,
      remove: async () => undefined,
    }
    expect(await pendingFor(failing)).toBe('none')
  })

  it('hasPendingAccountDeletion still answers as before (true for young and settled)', async () => {
    expect(await hasPendingAccountDeletion({ store: memoryReceipts(await aged(60_000)).store, owner })).toBe(true)
    expect(await hasPendingAccountDeletion({ store: memoryReceipts(await aged(2 * deletionReceiptSettledMs)).store, owner })).toBe(true)
  })
})

describe('the public entry exports the receipt client part for the app', () => {
  it('has finishAccountDeletionOnStart, hasPendingAccountDeletion and deletionReceiptSettledMs', async () => {
    const entry = await import('../index')
    expect(entry.finishAccountDeletionOnStart).toBe(finishAccountDeletionOnStart)
    expect(entry.hasPendingAccountDeletion).toBe(hasPendingAccountDeletion)
    expect(entry.pendingAccountDeletion).toBe(pendingAccountDeletion)
    expect(entry.deletionReceiptSettledMs).toBe(deletionReceiptSettledMs)
  })
})

describe('createSupabaseAccountServer: delete-account and account-deletion-status', () => {
  const answering = (status: number, data: unknown) => {
    const invoke = vi.fn(async () => ({ status, data }))
    return { server: createSupabaseAccountServer({ rpc: vi.fn(), invoke }), invoke }
  }
  const hash = 'a1'.repeat(32)

  it('sends receiptHash only when there is one', async () => {
    const { server, invoke } = answering(200, { status: 'deleted', pending: [] })
    await server.deleteAccount({ appleAuthorizationCode: null, receiptHash: hash })
    await server.deleteAccount({ appleAuthorizationCode: 'c', receiptHash: hash })
    await server.deleteAccount({ appleAuthorizationCode: null, receiptHash: null })
    expect(invoke.mock.calls).toEqual([
      ['delete-account', { receiptHash: hash }],
      ['delete-account', { appleAuthorizationCode: 'c', receiptHash: hash }],
      ['delete-account', {}],
    ])
  })

  it('maps delete-account answers: 503 and 4xx server (nothing deleted), other 5xx or an odd body unanswered', async () => {
    for (const [status, kind] of [
      [503, 'server'],
      [400, 'server'],
      [413, 'server'],
      [500, 'unanswered'],
      [502, 'unanswered'],
      [504, 'unanswered'],
      [200, 'unanswered'],
    ] as const) {
      await expect(answering(status, { status: 'x' }).server.deleteAccount({ appleAuthorizationCode: null })).rejects.toMatchObject({ kind })
    }
  })

  it('without receipts, a gateway 5xx still ends as failed (as before the receipt)', async () => {
    const { server } = answering(504, null)
    expect(await deleteAccount({ server, isOnline: async () => true, wipe: async () => undefined })).toEqual({ status: 'failed', reason: 'server' })
  })

  it('asks account-deletion-status with the receipt and reads deleted or not_found; anything else is unanswered', async () => {
    const found = answering(200, { status: 'deleted' })
    expect(await found.server.deletionStatus('r'.repeat(43))).toBe('deleted')
    expect(found.invoke).toHaveBeenCalledWith('account-deletion-status', { receipt: 'r'.repeat(43) })
    expect(await answering(200, { status: 'not_found' }).server.deletionStatus('r')).toBe('not_found')
    expect(await answering(200, { status: 'pending' }).server.deletionStatus('r')).toBe('pending')
    await expect(answering(503, { status: 'unavailable' }).server.deletionStatus('r')).rejects.toMatchObject({ kind: 'unanswered' })
    await expect(answering(200, { status: 'maybe' }).server.deletionStatus('r')).rejects.toMatchObject({ kind: 'unanswered' })
    const thrown = createSupabaseAccountServer({
      rpc: vi.fn(),
      invoke: async () => {
        throw new TypeError('offline')
      },
    })
    await expect(thrown.deletionStatus('r')).rejects.toMatchObject({ kind: 'offline' })
  })
})

describe('createSupabaseAccountServer: register_account_deletion (ruling 7.4 E)', () => {
  it('calls the RPC with the hash as bytea text, and maps refusals', async () => {
    const hash = 'c3'.repeat(32)
    const rpc = vi.fn(async () => ({ data: true, error: null, status: 200 }))
    const server = createSupabaseAccountServer({ rpc, invoke: vi.fn() })
    await server.registerDeletion(hash)
    expect(rpc).toHaveBeenCalledWith('register_account_deletion', { p_hash: `\\x${hash}` })

    const refused = createSupabaseAccountServer({
      rpc: async () => ({ data: null, error: { code: '42501', message: 'm' }, status: 403 }),
      invoke: vi.fn(),
    })
    await expect(refused.registerDeletion(hash)).rejects.toMatchObject({ kind: 'auth' })
    const thrown = createSupabaseAccountServer({
      rpc: async () => {
        throw new TypeError('offline')
      },
      invoke: vi.fn(),
    })
    await expect(thrown.registerDeletion(hash)).rejects.toMatchObject({ kind: 'offline' })
  })
})

describe('Dr. Fatima receipt check C1: delete-account only after the registration is confirmed', () => {
  it('the delete is sent only after registerDeletion resolved, with the same hash', async () => {
    const { deps, backend, order } = setup()
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order.slice(0, 3)).toEqual(['save', 'register', 'invoke'])
    const [registered, deleted] = backend.calls
    expect(registered?.replace('register:', '')).toBe(deleted?.replace('delete:', ''))
  })

  it('a failed registration is offline or failed (try again), never unknown, and sends no delete', async () => {
    for (const answer of [401, 503, 'offline'] as const) {
      const { deps, backend } = setup()
      backend.control.registerAnswer = answer
      const result = await deleteAccount(deps)
      expect(result.status).not.toBe('unknown')
      expect(['offline', 'failed']).toContain(result.status)
      expect(backend.calls.some((call) => call.startsWith('delete'))).toBe(false)
      expect(await hasPendingAccountDeletion({ store: deps.receipts?.store as DeletionReceiptStore, owner })).toBe(false)
    }
  })
})

describe('Dr. Fatima receipt check C2: one session refresh before a wipe on not_found', () => {
  // The registration was dropped at the 5-row cap: the account is live, but the status says not_found.
  const droppedAtCap = async (session: Parameters<typeof refresh>[0]) => {
    const stored = await storedFor()
    const context = setup({ stored, unregistered: true, session })
    return { ...context, hash: sha256Hex(stored.receipt) }
  }

  it('"Try again": the refresh works for the owner, so the same receipt is registered again and the delete is sent', async () => {
    const { deps, backend, order, hash } = await droppedAtCap('refreshed')
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(backend.calls).toEqual(['status', `register:${hash}`, `delete:${hash}`])
    expect(order).toEqual(['status', 'register', 'invoke', 'wipe', 'remove'])
  })

  it('"Try again": registering again fails: unknown, nothing wiped, the receipt kept', async () => {
    const { deps, backend, order, receipts } = await droppedAtCap('refreshed')
    backend.control.registerAnswer = 503
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    expect(order).not.toContain('wipe')
    expect(receipts.current()).not.toBeNull()
  })

  it('"Try again": a refused refresh, no session, or a refresh for another account: the account is gone, wipe', async () => {
    for (const session of ['refused', 'noSession', 'refreshedOther'] as const) {
      const { deps, backend, order } = await droppedAtCap(session)
      expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
      expect(backend.calls).toEqual(['status'])
      expect(order).toEqual(['status', 'wipe', 'remove'])
    }
  })

  it('"Try again": the refresh gets no answer: unknown, nothing wiped', async () => {
    const { deps, order } = await droppedAtCap('throws')
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    expect(order).toEqual(['status'])
  })

  it('app start: the refresh works: stillPending, nothing wiped, the receipt kept', async () => {
    const backend = fakeServer()
    const receipts = memoryReceipts(await storedFor())
    const wiped: string[] = []
    const run = (session: Parameters<typeof refresh>[0]) =>
      finishAccountDeletionOnStart({
        server: backend.server,
        receipts: { store: receipts.store, owner, refreshSession: refresh(session) },
        wipe: async () => void wiped.push('wipe'),
        now: () => now,
        timeoutMs: 20,
      })
    expect(await run('refreshed')).toBe('stillPending')
    expect(await run('throws')).toBe('notDeleted')
    expect(await run('never')).toBe('notDeleted')
    expect(wiped).toEqual([])
    expect(receipts.current()).not.toBeNull()
    expect(await run('refreshedOther')).toBe('deleted')
    expect(wiped).toEqual(['wipe'])
  })

  it('app start: a refused refresh or no session after not_found: wipe (the purged-receipt case)', async () => {
    for (const session of ['refused', 'noSession'] as const) {
      const backend = fakeServer()
      const receipts = memoryReceipts(await storedFor())
      const result = await finishAccountDeletionOnStart({
        server: backend.server,
        receipts: { store: receipts.store, owner, refreshSession: refresh(session) },
        wipe: async () => undefined,
        now: () => now,
        timeoutMs: 20,
      })
      expect(result).toBe('deleted')
      expect(receipts.current()).toBeNull()
    }
  })

  it('the refresh is asked only after not_found, never for deleted or pending', async () => {
    let asked = 0
    const counting: RefreshSession = async () => {
      asked += 1
      return { status: 'refreshed', userId: owner }
    }
    for (const state of ['deleted', 'pending'] as const) {
      const backend = fakeServer()
      const stored = await storedFor()
      const hash = sha256Hex(stored.receipt)
      if (state === 'deleted') backend.recorded.add(hash)
      else backend.registered.add(hash)
      await finishAccountDeletionOnStart({
        server: backend.server,
        receipts: { store: memoryReceipts(stored).store, owner, refreshSession: counting },
        wipe: async () => undefined,
        now: () => now,
        timeoutMs: 20,
      })
    }
    expect(asked).toBe(0)
  })
})

describe('the 20-row refusal (Hirao re-review): errcode 54000 from register_account_deletion', () => {
  it('maps to failed (cap) with nothing sent and no receipt left, never unknown or server (no Try again loop)', async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { code: '54000', message: 'm' }, status: 400 }))
    const invoke = vi.fn(async () => ({ status: 200, data: { status: 'deleted', pending: [] } }))
    const server = createSupabaseAccountServer({ rpc, invoke })
    await expect(server.registerDeletion('a1'.repeat(32))).rejects.toMatchObject({ kind: 'cap' })

    const receipts = memoryReceipts(null)
    const result = await deleteAccount({
      server,
      isOnline: async () => true,
      wipe: async () => undefined,
      receipts: { store: receipts.store, crypto: nodeCrypto, owner, now: () => now, refreshSession: refresh() },
    })
    expect(result).toEqual({ status: 'failed', reason: 'cap' })
    expect(invoke).not.toHaveBeenCalled()
    expect(receipts.current()).toBeNull()
  })

  it('54000 from another function stays a server failure', async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { code: '54000', message: 'm' }, status: 400 }))
    const server = createSupabaseAccountServer({ rpc, invoke: vi.fn() })
    await expect(server.cancelDeletion('a1'.repeat(32))).rejects.toMatchObject({ kind: 'server' })
  })
})

describe('the 20-row refusal answered as false (counted on the server)', () => {
  it('register_account_deletion answering false is a failed registration (cap, DR-F1): nothing sent', async () => {
    const invoke = vi.fn(async () => ({ status: 200, data: { status: 'deleted', pending: [] } }))
    const server = createSupabaseAccountServer({ rpc: async () => ({ data: false, error: null, status: 200 }), invoke })
    await expect(server.registerDeletion('a1'.repeat(32))).rejects.toMatchObject({ kind: 'cap' })
    const receipts = memoryReceipts(null)
    expect(
      await deleteAccount({
        server,
        isOnline: async () => true,
        wipe: async () => undefined,
        receipts: { store: receipts.store, crypto: nodeCrypto, owner, now: () => now, refreshSession: refresh() },
      }),
    ).toEqual({ status: 'failed', reason: 'cap' })
    expect(invoke).not.toHaveBeenCalled()
    const odd = createSupabaseAccountServer({ rpc: async () => ({ data: null, error: null, status: 200 }), invoke })
    await expect(odd.registerDeletion('a1'.repeat(32))).rejects.toMatchObject({ kind: 'response' })
  })
})

describe('the cap reason through the flows (DR-F1: a distinct reason, never a Try again loop)', () => {
  it('a 503 from registration stays failed (server): Try again is offered for that one', async () => {
    const { deps, backend } = setup()
    backend.control.registerAnswer = 503
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'server' })
  })

  it('first Delete refused by the cap: failed (cap), nothing sent, no receipt left', async () => {
    const { deps, backend, receipts } = setup()
    backend.control.registerAnswer = 'cap'
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'cap' })
    expect(backend.calls.some((call) => call.startsWith('delete:'))).toBe(false)
    expect(receipts.current()).toBeNull()
  })

  it('deleteAccountOnServer throws AccountDataError(cap), so the app can tell it from server', async () => {
    const { deps, backend } = setup()
    backend.control.registerAnswer = 'cap'
    const { wipe: _wipe, ...account } = deps
    await expect(deleteAccountOnServerResult(account)).rejects.toMatchObject({ kind: 'cap' })
  })

  it('"Try again" that has to register again and is refused by the cap: failed (cap), receipt removed, no delete', async () => {
    const stored = await storedFor()
    const { deps, backend, receipts } = setup({ stored, unregistered: true, session: 'refreshed' })
    backend.control.registerAnswer = 'cap'
    expect(await deleteAccount(deps)).toEqual({ status: 'failed', reason: 'cap' })
    expect(backend.calls.some((call) => call.startsWith('delete:'))).toBe(false)
    expect(receipts.current()).toBeNull()
  })
})

describe('keepAccount ("Keep my account": Dr. Fatima receipt check section 5; architecture 5.4.2 section 8a)', () => {
  const keepWith = async (
    options: {
      status?: 'pending' | 'deleted' | 'notFound' | 'noAnswer' | 'never'
      session?: Parameters<typeof refresh>[0]
      online?: boolean
      /** The receipt's age; the default (2 hours) is settled. */
      ageMs?: number
    } = {},
  ) => {
    const backend = fakeServer()
    const stored = { ...(await storedFor()), createdAt: new Date(now.getTime() - (options.ageMs ?? 2 * 60 * 60 * 1000)).toISOString() }
    const hash = sha256Hex(stored.receipt)
    const status = options.status ?? 'pending'
    if (status === 'pending') backend.registered.add(hash)
    if (status === 'deleted') backend.recorded.add(hash)
    if (status === 'noAnswer') backend.control.statusAnswer = 'noAnswer'
    if (status === 'never') backend.control.statusAnswer = 'never'
    const receipts = memoryReceipts(stored)
    const wipe = vi.fn(async () => undefined)
    const run = (server: Parameters<typeof keepAccount>[0]['server'] = backend.server) =>
      keepAccount({
        server,
        receipts: { store: receipts.store, owner, crypto: nodeCrypto, refreshSession: refresh(options.session), now: () => now },
        isOnline: async () => options.online ?? true,
        wipe,
        timeoutMs: 20,
      })
    return { backend, receipts, hash, wipe, run, stored }
  }

  it('pending for a receipt older than 1 hour: cancels this phone\'s registration and removes the receipt; no wipe', async () => {
    const { backend, receipts, hash, wipe, run } = await keepWith({ status: 'pending' })
    expect(await run()).toBe('cancelled')
    expect(backend.calls).toEqual(['status', `cancel:${hash}`])
    expect(backend.registered.has(hash)).toBe(false)
    expect(receipts.current()).toBeNull()
    expect(wipe).not.toHaveBeenCalled()
    expect(await hasPendingAccountDeletion({ store: receipts.store, owner })).toBe(false)
  })

  it('pending for a young receipt (1 hour or less): the first request may still run; nothing changes, cancel never called', async () => {
    for (const ageMs of [5 * 60 * 1000, deletionReceiptSettledMs]) {
      const { backend, receipts, hash, stored, wipe, run } = await keepWith({ status: 'pending', ageMs })
      expect(await run()).toBe('unknown')
      expect(backend.calls).toEqual(['status'])
      expect(backend.registered.has(hash)).toBe(true)
      expect(receipts.current()).toEqual(stored)
      expect(receipts.events).toEqual([])
      expect(wipe).not.toHaveBeenCalled()
    }
  })

  it('pending with an unreadable createdAt is not settled either: nothing changes', async () => {
    const { backend, receipts, wipe } = await keepWith({ status: 'pending' })
    const odd = { ...(receipts.current() as StoredDeletionReceipt), createdAt: 'not a date' }
    const oddReceipts = memoryReceipts(odd)
    backend.registered.add(sha256Hex(odd.receipt))
    const result = await keepAccount({
      server: backend.server,
      receipts: { store: oddReceipts.store, owner, crypto: nodeCrypto, refreshSession: refresh(), now: () => now },
      isOnline: async () => true,
      wipe,
      timeoutMs: 20,
    })
    expect(result).toBe('unknown')
    expect(oddReceipts.current()).toEqual(odd)
  })

  it('pending, but the cancel call fails (expired session): the local receipt goes, the server row stays harmlessly', async () => {
    const { backend, receipts, hash, wipe, run } = await keepWith({ status: 'pending' })
    backend.control.cancelAnswer = 401
    expect(await run()).toBe('localOnly')
    expect(receipts.current()).toBeNull()
    expect(backend.registered.has(hash)).toBe(true)
    expect(wipe).not.toHaveBeenCalled()
  })

  it('deleted: the first request already deleted the account; wipe, then the receipt goes (deletedNotice)', async () => {
    const { backend, receipts, wipe, run } = await keepWith({ status: 'deleted' })
    expect(await run()).toBe('deleted')
    expect(wipe).toHaveBeenCalledTimes(1)
    expect(receipts.events).toEqual(['remove'])
    expect(receipts.current()).toBeNull()
    expect(backend.calls.some((call) => call.startsWith('cancel:'))).toBe(false)
  })

  it('not_found with the session refresh refused (or no session): the account is gone; wipe (deletedNotice)', async () => {
    for (const session of ['refused', 'noSession'] as const) {
      const { receipts, wipe, run } = await keepWith({ status: 'notFound', session })
      expect(await run()).toBe('deleted')
      expect(wipe).toHaveBeenCalledTimes(1)
      expect(receipts.current()).toBeNull()
    }
  })

  it('not_found while the refresh still works for the owner: the account is there; cancel, never wipe (C2)', async () => {
    const { receipts, wipe, run } = await keepWith({ status: 'notFound', session: 'refreshed' })
    expect(await run()).toBe('cancelled')
    expect(wipe).not.toHaveBeenCalled()
    expect(receipts.current()).toBeNull()
  })

  it('offline: nothing changes, the receipt stays, no call (unknown with the offline line)', async () => {
    const { backend, receipts, stored, wipe, run } = await keepWith({ online: false })
    expect(await run()).toBe('unknown')
    expect(backend.calls).toEqual([])
    expect(receipts.current()).toEqual(stored)
    expect(wipe).not.toHaveBeenCalled()
  })

  it('no answer, or a status call that never answers (5 s limit): nothing changes, the receipt stays', async () => {
    for (const status of ['noAnswer', 'never'] as const) {
      const { backend, receipts, stored, wipe, run } = await keepWith({ status })
      expect(await run()).toBe('unknown')
      expect(receipts.current()).toEqual(stored)
      expect(wipe).not.toHaveBeenCalled()
      expect(backend.calls.some((call) => call.startsWith('cancel:'))).toBe(false)
    }
  })

  it('not_found and the refresh gets no answer: nothing changes, the receipt stays', async () => {
    for (const session of ['throws', 'never'] as const) {
      const { receipts, stored, wipe, run } = await keepWith({ status: 'notFound', session })
      expect(await run()).toBe('unknown')
      expect(receipts.current()).toEqual(stored)
      expect(wipe).not.toHaveBeenCalled()
    }
  })

  it('no server port (signed out): the status cannot be asked, so nothing changes', async () => {
    const { receipts, stored, run } = await keepWith()
    expect(await run(null)).toBe('unknown')
    expect(receipts.current()).toEqual(stored)
  })

  it('nothing pending, or a receipt for another account: no call', async () => {
    const backend = fakeServer()
    const keep = (store: DeletionReceiptStore) =>
      keepAccount({
        server: backend.server,
        receipts: { store, owner, crypto: nodeCrypto, refreshSession: refresh(), now: () => now },
        isOnline: async () => true,
        wipe: async () => undefined,
      })
    expect(await keep(memoryReceipts(null).store)).toBe('noReceipt')
    expect(await keep(memoryReceipts(await storedFor('22222222-2222-2222-2222-222222222222')).store)).toBe('noReceipt')
    expect(backend.calls).toEqual([])
  })

  it('the Supabase port calls cancel_account_deletion with the hash as bytea text', async () => {
    const hash = 'c3'.repeat(32)
    const rpc = vi.fn(async () => ({ data: true, error: null, status: 200 }))
    await createSupabaseAccountServer({ rpc, invoke: vi.fn() }).cancelDeletion(hash)
    expect(rpc).toHaveBeenCalledWith('cancel_account_deletion', { p_hash: `\\x${hash}` })
  })
})

describe('signInToFinish (Hirao, 5.4.2; Dr. Fatima receipt check section 3)', () => {
  it('not_found, the refresh confirms the account, re-registered, then 401: flagged, receipt kept', async () => {
    const stored = await storedFor()
    const { deps, backend, receipts } = setup({ stored, unregistered: true, session: 'refreshed' })
    backend.control.deleteAnswer = 401
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown', signInToFinish: true })
    expect(receipts.current()).not.toBeNull()
  })

  it('every other unknown stays unflagged: no answer on the first delete, then a status with no answer', async () => {
    const { deps, backend } = setup()
    backend.control.deleteAnswer = 'noAnswer'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    backend.control.deleteAnswer = 401
    backend.control.statusAnswer = 'noAnswer'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
  })

  it('a resend that gets no answer stays unflagged', async () => {
    const { deps, backend } = setup({ stored: await storedFor() })
    backend.control.deleteAnswer = 'noAnswer'
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
  })

  it('deleteAccountOnServerResult carries the flag for the app; plain unknown is false', async () => {
    const flagged = setup({ stored: await storedFor() })
    flagged.backend.control.deleteAnswer = 401
    expect(await deleteAccountOnServerResult(flagged.deps)).toEqual({ status: 'unknown', signInToFinish: true })
    const plain = setup()
    plain.backend.control.deleteAnswer = 'noAnswer'
    expect(await deleteAccountOnServerResult(plain.deps)).toEqual({ status: 'unknown', signInToFinish: false })
    expect(await deleteAccountOnServerResult(setup().deps)).toEqual({ status: 'deleted' })
    const phoneOnly = setup({ owner: null })
    expect(await deleteAccountOnServerResult({ ...phoneOnly.deps, server: null })).toEqual({ status: 'noAccount' })
  })

  it('"Try again": a session refresh that never answers gives up after 5 seconds: unknown, nothing wiped', async () => {
    vi.useFakeTimers()
    try {
      const { deps, order } = setup({ stored: await storedFor(), unregistered: true, session: 'never' })
      const result = deleteAccount(deps)
      await vi.advanceTimersByTimeAsync(4999)
      let settled = false
      void result.then(() => (settled = true))
      await vi.advanceTimersByTimeAsync(0)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(await result).toEqual({ status: 'unknown' })
      expect(order).toEqual(['status'])
    } finally {
      vi.useRealTimers()
    }
  })
})
