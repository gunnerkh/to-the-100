import { createHash, randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import {
  AccountDataError,
  type AccountDeletionServer,
  createPrivacyDeletionServices,
  createSupabaseAccountServer,
  deleteAccount,
  type DeleteAccountDeps,
  finishAccountDeletionOnStart,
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

describe('decideAccountDeletion: every row of the phone decision table (W9)', () => {
  const rows: [string, AccountDeletionSituation, AccountDeletionDecision][] = [
    ['first Delete, receipt write fails: nothing sent', { kind: 'receiptSaveFailed' }, 'failed'],
    ['first Delete, 200 deleted', { kind: 'deleteAnswered', attempt: 'first', answer: 'deleted' }, 'wipe'],
    ['first Delete, 503 or 4xx other than 401', { kind: 'deleteAnswered', attempt: 'first', answer: 'failed' }, 'failed'],
    ['first Delete, no answer', { kind: 'deleteAnswered', attempt: 'first', answer: 'noAnswer' }, 'unknown'],
    ['first Delete, 401: refused before anything ran (E23)', { kind: 'deleteAnswered', attempt: 'first', answer: 'unauthorized' }, 'failed'],
    ['retry, status deleted', { kind: 'statusAnswered', trigger: 'retry', answer: 'deleted' }, 'wipe'],
    ['app start, status deleted', { kind: 'statusAnswered', trigger: 'appStart', answer: 'deleted' }, 'wipe'],
    ['retry, status not_found: send again with the same receipt', { kind: 'statusAnswered', trigger: 'retry', answer: 'notFound' }, 'sendDelete'],
    ['retry, not_found, then 200', { kind: 'deleteAnswered', attempt: 'retry', answer: 'deleted' }, 'wipe'],
    ['retry, not_found, then 503 or 4xx', { kind: 'deleteAnswered', attempt: 'retry', answer: 'failed' }, 'failed'],
    ['retry, not_found, then no answer', { kind: 'deleteAnswered', attempt: 'retry', answer: 'noAnswer' }, 'unknown'],
    ['retry, not_found, then 401: never failed', { kind: 'deleteAnswered', attempt: 'retry', answer: 'unauthorized' }, 'unknown'],
    ['retry, status no answer or 5xx', { kind: 'statusAnswered', trigger: 'retry', answer: 'noAnswer' }, 'unknown'],
    ['app start, status not_found', { kind: 'statusAnswered', trigger: 'appStart', answer: 'notFound' }, 'nothing'],
    ['app start, status no answer', { kind: 'statusAnswered', trigger: 'appStart', answer: 'noAnswer' }, 'nothing'],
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
        (['deleted', 'notFound', 'noAnswer'] as const).map((answer) => ({ kind: 'statusAnswered' as const, trigger, answer })),
      ),
    ]
    expect(all).toHaveLength(rows.length)
    for (const situation of all) expect(rows.some(([, row]) => JSON.stringify(row) === JSON.stringify(situation))).toBe(true)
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
})

// A server with the 5.4.1 rules: a deletion with a receipt hash records it; the status answers by receipt, no session.
const fakeServer = () => {
  const recorded = new Set<string>()
  const calls: string[] = []
  const control = {
    deleteAnswer: 'ok' as 'ok' | 'noAnswerAfterDeleting' | 'noAnswer' | 401 | 503 | 400,
    statusAnswer: 'byReceipt' as 'byReceipt' | 'noAnswer' | 'never',
    deleted: false,
  }
  const server: AccountDeletionServer = {
    deleteAccount: async ({ appleAuthorizationCode, receiptHash }) => {
      calls.push(`delete:${receiptHash ?? 'none'}${appleAuthorizationCode ? `:${appleAuthorizationCode}` : ''}`)
      const answer = control.deleteAnswer
      if (answer === 401) throw new AccountDataError('auth')
      if (answer === 503 || answer === 400) throw new AccountDataError('server')
      if (answer === 'noAnswer') throw new AccountDataError('offline')
      control.deleted = true
      if (receiptHash) recorded.add(receiptHash)
      if (answer === 'noAnswerAfterDeleting') throw new AccountDataError('offline')
      return { pending: [] }
    },
    deletionStatus: async (receipt) => {
      calls.push('status')
      if (control.statusAnswer === 'never') return new Promise(() => undefined)
      if (control.statusAnswer === 'noAnswer') throw new AccountDataError('unanswered')
      return recorded.has(sha256Hex(receipt)) ? 'deleted' : 'not_found'
    },
  }
  return { server, recorded, calls, control }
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

const setup = (options: { stored?: StoredDeletionReceipt | null; failSave?: boolean; owner?: string | null; online?: boolean } = {}) => {
  const backend = fakeServer()
  const receipts = memoryReceipts(options.stored ?? null, { failSave: options.failSave })
  const order: string[] = []
  const deps: DeleteAccountDeps = {
    server: {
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
  it('saves the receipt before the request, sends its SHA-256, wipes, then removes the receipt', async () => {
    const { deps, backend, receipts, order } = setup()
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['save', 'invoke', 'wipe', 'remove'])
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
    expect(backend.calls).toEqual([`delete:${sha256Hex(saved?.receipt ?? '')}`])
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
    expect(apple.backend.calls[0]).toMatch(/^delete:[0-9a-f]{64}:apple-code$/)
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

  it('status not_found: delete-account again with the same receipt hash', async () => {
    const stored = await storedFor()
    const { deps, backend, order } = setup({ stored })
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['status', 'invoke', 'wipe', 'remove'])
    expect(backend.calls).toEqual(['status', `delete:${sha256Hex(stored.receipt)}`])
  })

  it('status not_found, then 401: unknown, never failed (another phone may have deleted it)', async () => {
    const { deps, backend, receipts, order } = setup({ stored: await storedFor() })
    backend.control.deleteAnswer = 401
    expect(await deleteAccount(deps)).toEqual({ status: 'unknown' })
    expect(order).not.toContain('wipe')
    expect(receipts.current()).not.toBeNull()
  })

  it('status not_found, then 503: failed (true), and the receipt goes', async () => {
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
    expect(order).toEqual(['save', 'invoke', 'status', 'wipe', 'remove'])
  })

  it('a receipt for another account is removed without a call, and a new first attempt runs', async () => {
    const other = await storedFor('22222222-2222-2222-2222-222222222222')
    const { deps, backend, receipts, order } = setup({ stored: other })
    expect(await deleteAccount(deps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(order).toEqual(['remove', 'save', 'invoke', 'wipe', 'remove'])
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
    expect(done.order).toEqual(['save', 'invoke'])

    const bound = setup()
    await expect(services({ ...bound.deps, server: null }).deleteAccountOnServer()).rejects.toMatchObject({ kind: 'auth' })
    const phoneOnly = setup({ owner: null })
    expect(await services({ ...phoneOnly.deps, server: null }).deleteAccountOnServer()).toBe('noAccount')
    const unsaved = setup({ failSave: true })
    await expect(services(unsaved.deps).deleteAccountOnServer()).rejects.toMatchObject({ kind: 'receipt' })
  })
})

describe('finishAccountDeletionOnStart (E22)', () => {
  const start = async (options: { stored?: StoredDeletionReceipt | null; owner?: string | null; recorded?: boolean; status?: 'byReceipt' | 'noAnswer' | 'never'; noServer?: boolean } = {}) => {
    const backend = fakeServer()
    backend.control.statusAnswer = options.status ?? 'byReceipt'
    const receipts = memoryReceipts(options.stored === undefined ? await storedFor() : options.stored)
    if (options.recorded) backend.recorded.add(sha256Hex(receipts.current()?.receipt ?? ''))
    const order: string[] = []
    const result = await finishAccountDeletionOnStart({
      server: options.noServer ? null : backend.server,
      receipts: {
        store: { ...receipts.store, remove: async () => void order.push('remove') },
        owner: options.owner === undefined ? owner : options.owner,
      },
      wipe: async () => void order.push('wipe'),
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

  it('not_found, no answer, a time-out or no server: start as normal, nothing deleted', async () => {
    expect(await start()).toEqual({ result: 'notDeleted', order: [], calls: ['status'] })
    expect(await start({ status: 'noAnswer' })).toEqual({ result: 'notDeleted', order: [], calls: ['status'] })
    expect(await start({ status: 'never' })).toEqual({ result: 'notDeleted', order: [], calls: ['status'] })
    expect(await start({ noServer: true, recorded: true })).toEqual({ result: 'notDeleted', order: [], calls: [] })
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
