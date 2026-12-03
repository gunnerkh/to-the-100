/**
 * @jest-environment node
 */
import { createSyncStateRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { deletionReceiptStorageKey, type AccountDeletionServer, type StoredDeletionReceipt } from '@tothe100/platform-sync'
import { createHash } from 'node:crypto'
import {
  canOpenPendingReminder,
  checkDeletionReceiptOnStart,
  createAppDeletionReceiptCrypto,
  createAppDeletionReceiptStore,
  createRefreshSession,
  isPendingReminderDue,
  recordPendingReminderShown,
  type StartReceiptCheckDeps,
} from './deletionReceipts'
import { createPendingDeleteReminder, foregroundCheckIntervalMs } from './pendingDeleteReminder'
import { deletePendingShownKey } from './sync'
import { openTestDatabase } from './sync/testDatabase'

jest.mock('expo-secure-store', () => ({}))

// Architecture 5.4.2 sections 1, 2 and 6: the app's receipt ports, the start check and the once-a-day reminder.

const memoryStore = (entries: [string, string][] = []) => {
  const values = new Map(entries)
  return {
    values,
    getItem: jest.fn(async (key: string) => values.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => void values.set(key, value)),
    removeItem: jest.fn(async (key: string) => void values.delete(key)),
  }
}

describe('receipt ports', () => {
  it('the crypto adapter gives 32 random bytes and the known SHA-256 of "abc"', async () => {
    const crypto = createAppDeletionReceiptCrypto({
      getRandomBytesAsync: async (length) => new Uint8Array(length).fill(1),
      digest: async (_algorithm, data) => {
        const hash = createHash('sha256').update(data).digest()
        return hash.buffer.slice(hash.byteOffset, hash.byteOffset + hash.byteLength)
      },
    })
    expect((await crypto.randomBytes(32)).length).toBe(32)
    const hex = Buffer.from(await crypto.sha256(new TextEncoder().encode('abc'))).toString('hex')
    expect(hex).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('the store round-trips through secure storage under the exact key', async () => {
    const secure = memoryStore()
    const store = createAppDeletionReceiptStore(secure)
    const receipt: StoredDeletionReceipt = { receipt: 'A'.repeat(43), userId: 'user-1', createdAt: '2026-12-03T10:00:00.000Z' }
    await store.save(receipt)
    expect([...secure.values.keys()]).toEqual([deletionReceiptStorageKey])
    expect(await store.read()).toEqual(receipt)
    await store.remove()
    expect(await store.read()).toBeNull()
  })
})

describe('createRefreshSession (supabase-js refreshSession)', () => {
  const refreshWith = (result: unknown) => createRefreshSession({ refreshSession: jest.fn(async () => result as never) })

  it('a new session: refreshed with its user', async () => {
    expect(await refreshWith({ data: { session: { user: { id: 'user-1' } } }, error: null })()).toEqual({ status: 'refreshed', userId: 'user-1' })
  })

  it('Auth refused the refresh token: refused', async () => {
    expect(await refreshWith({ data: { session: null }, error: { name: 'AuthApiError', status: 400 } })()).toEqual({ status: 'refused' })
  })

  it('no stored session: noSession', async () => {
    expect(await refreshWith({ data: { session: null }, error: { name: 'AuthSessionMissingError', status: 400 } })()).toEqual({ status: 'noSession' })
    expect(await refreshWith({ data: { session: null }, error: null })()).toEqual({ status: 'noSession' })
  })

  it('an Auth 5xx is noAnswer, never refused: it says nothing about the account (C2)', async () => {
    expect(await refreshWith({ data: { session: null }, error: { name: 'AuthApiError', status: 500 } })()).toEqual({ status: 'noAnswer' })
    expect(await refreshWith({ data: { session: null }, error: { name: 'AuthApiError', status: 503 } })()).toEqual({ status: 'noAnswer' })
  })

  it('a 400 invalid refresh token is refused', async () => {
    expect(await refreshWith({ data: { session: null }, error: { name: 'AuthApiError', status: 400, code: 'refresh_token_not_found' } })()).toEqual({
      status: 'refused',
    })
  })

  it('a network failure is noAnswer, never refused (nothing is wiped on it)', async () => {
    expect(await refreshWith({ data: { session: null }, error: { name: 'AuthRetryableFetchError', status: 0 } })()).toEqual({ status: 'noAnswer' })
    expect(await createRefreshSession({ refreshSession: jest.fn(async () => Promise.reject(new Error('net'))) })()).toEqual({ status: 'noAnswer' })
  })
})

describe('the still-pending reminder: once per check-in day (DR-F6)', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

  it('is due on a day it has not shown, and not again that check-in day once shown', async () => {
    const store = memoryStore()
    expect(await isPendingReminderDue(store, at(3, 10))).toBe(true)
    await recordPendingReminderShown(store, at(3, 10))
    expect(store.values.get(deletePendingShownKey)).toBe('2026-12-03')
    expect(await isPendingReminderDue(store, at(3, 23, 30))).toBe(false)
  })

  it('the day turns at 04:00, not midnight: shown 23:50, not due at 00:10 or 03:59, due at 04:00', async () => {
    const store = memoryStore()
    await recordPendingReminderShown(store, at(3, 23, 50))
    expect(await isPendingReminderDue(store, at(4, 0, 10))).toBe(false)
    expect(await isPendingReminderDue(store, at(4, 3, 59))).toBe(false)
    expect(await isPendingReminderDue(store, at(4, 4, 0))).toBe(true)
  })

  it('a showing at 01:00 belongs to the day before', async () => {
    const store = memoryStore()
    await recordPendingReminderShown(store, at(4, 1))
    expect(store.values.get(deletePendingShownKey)).toBe('2026-12-03')
    expect(await isPendingReminderDue(store, at(4, 5))).toBe(true)
  })

  it('an unreadable store counts as shown: it never repeats the reminder', async () => {
    const store = { getItem: async () => Promise.reject(new Error('keychain')) }
    expect(await isPendingReminderDue(store, at(3, 10))).toBe(false)
  })

  it('opens only on a tab first screen, unlocked, with the keyboard down', () => {
    const open = { pathname: '/', isLocked: false, isKeyboardVisible: false }
    expect(canOpenPendingReminder(open)).toBe(true)
    expect(canOpenPendingReminder({ ...open, pathname: '/me' })).toBe(true)
    for (const pathname of ['/check-in', '/need-help', '/onboarding/welcome', '/snap', '/delete-account', '/weekly-review']) {
      expect(canOpenPendingReminder({ ...open, pathname })).toBe(false)
    }
    expect(canOpenPendingReminder({ ...open, isLocked: true })).toBe(false)
    expect(canOpenPendingReminder({ ...open, isKeyboardVisible: true })).toBe(false)
  })

  it('the foreground check: at most once in 10 minutes, never on the delete screen', () => {
    const reminder = createPendingDeleteReminder()
    expect(reminder.shouldCheckOnForeground(0, '/delete-account')).toBe(false)
    expect(reminder.shouldCheckOnForeground(0, '/')).toBe(true)
    expect(reminder.shouldCheckOnForeground(foregroundCheckIntervalMs - 1, '/')).toBe(false)
    expect(reminder.shouldCheckOnForeground(foregroundCheckIntervalMs, '/me')).toBe(true)
  })

  it('a stillPending result is taken once', () => {
    const reminder = createPendingDeleteReminder()
    const listener = jest.fn()
    reminder.subscribe(listener)
    reminder.markStillPending()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(reminder.takeStillPending()).toBe(true)
    expect(reminder.takeStillPending()).toBe(false)
  })
})

describe('checkDeletionReceiptOnStart (5.4.2 section 2)', () => {
  const now = () => new Date('2026-12-03T12:00:00.000Z')
  const receipt = (userId = 'user-1', createdAt = '2026-12-03T09:00:00.000Z'): StoredDeletionReceipt => ({ receipt: 'A'.repeat(43), userId, createdAt })
  let db: SqlDatabase

  beforeEach(async () => {
    db = await openTestDatabase()
    await createSyncStateRepository(db).set('syncedUserId', 'user-1')
  })

  const deps = (overrides: Partial<StartReceiptCheckDeps> & { stored?: StoredDeletionReceipt | null; status?: AccountDeletionServer['deletionStatus'] } = {}) => {
    const { stored = receipt(), status = async () => 'deleted' as const, ...rest } = overrides
    const secure = memoryStore(stored ? [[deletionReceiptStorageKey, JSON.stringify(stored)]] : [])
    const order: string[] = []
    const checkDeps: StartReceiptCheckDeps = {
      db,
      store: createAppDeletionReceiptStore(secure),
      server: { deletionStatus: jest.fn(status) },
      refreshSession: jest.fn(async () => ({ status: 'refused' as const })),
      isOnline: async () => true,
      wipe: jest.fn(async () => void order.push('wipe')),
      markDeletedNotice: jest.fn(async () => void order.push('notice')),
      now,
      timeoutMs: 50,
      ...rest,
    }
    return { checkDeps, secure, order }
  }

  it('no receipt: no call, the app starts as normal', async () => {
    const { checkDeps } = deps({ stored: null })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('noReceipt')
    expect(checkDeps.server.deletionStatus).not.toHaveBeenCalled()
  })

  it('status deleted: wipes, then sets the notice once, then the receipt goes', async () => {
    const { checkDeps, order, secure } = deps()
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('deleted')
    expect(order).toEqual(['wipe', 'notice'])
    expect(secure.values.has(deletionReceiptStorageKey)).toBe(false)
  })

  it('not_found with the refresh refused: wipe and the notice', async () => {
    const { checkDeps, order } = deps({ status: async () => 'not_found' })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('deleted')
    expect(order).toEqual(['wipe', 'notice'])
  })

  it('not_found with an Auth 500 on the refresh: nothing wiped, the receipt stays (C2)', async () => {
    const refreshSession = createRefreshSession({
      refreshSession: jest.fn(async () => ({ data: { session: null }, error: { name: 'AuthApiError', status: 500 } })),
    })
    const { checkDeps, secure } = deps({ status: async () => 'not_found', refreshSession })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('notDeleted')
    expect(checkDeps.wipe).not.toHaveBeenCalled()
    expect(checkDeps.markDeletedNotice).not.toHaveBeenCalled()
    expect(secure.values.has(deletionReceiptStorageKey)).toBe(true)
  })

  it('a settled pending: stillPending, nothing wiped, receipt kept', async () => {
    const { checkDeps, secure } = deps({ status: async () => 'pending' })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('stillPending')
    expect(checkDeps.wipe).not.toHaveBeenCalled()
    expect(secure.values.has(deletionReceiptStorageKey)).toBe(true)
  })

  it('offline: no call and no wait, nothing deleted (even when the server would say deleted)', async () => {
    const { checkDeps } = deps({ isOnline: async () => false })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('notDeleted')
    expect(checkDeps.server.deletionStatus).not.toHaveBeenCalled()
  })

  it('an answer after the limit is ignored: notDeleted, nothing wiped', async () => {
    const { checkDeps } = deps({ status: () => new Promise((resolve) => setTimeout(() => resolve('deleted'), 200)) })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('notDeleted')
    expect(checkDeps.wipe).not.toHaveBeenCalled()
  })

  it('a receipt for another account is dropped without a call', async () => {
    const { checkDeps, secure } = deps({ stored: receipt('user-2') })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('droppedOtherAccount')
    expect(checkDeps.server.deletionStatus).not.toHaveBeenCalled()
    expect(secure.values.has(deletionReceiptStorageKey)).toBe(false)
  })

  it('a throwing store or network check counts as notDeleted (never throws out of the open)', async () => {
    const { checkDeps } = deps({ isOnline: async () => Promise.reject(new Error('net')) })
    expect(await checkDeletionReceiptOnStart(checkDeps)).toBe('notDeleted')
  })

  it('a wipe that throws is thrown, so the open fails and the marker finishes it on retry', async () => {
    const { checkDeps } = deps({ wipe: async () => Promise.reject(new Error('disk')) })
    await expect(checkDeletionReceiptOnStart(checkDeps)).rejects.toThrow('disk')
  })
})
