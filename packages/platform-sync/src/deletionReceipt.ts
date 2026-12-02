/**
 * The account-deletion receipt (architecture 5.4.1, Hirao). Before the first `delete-account` request the phone makes
 * a random receipt, stores it in secure storage (this device only, outside the database, which the wipe deletes) and
 * sends only its SHA-256. The server records the hash with the data deletion, in one transaction, so later the
 * JWT-free `account-deletion-status` can say whether that request deleted the account, after the token expired.
 *
 * The randomness and SHA-256 come in through `DeletionReceiptCrypto` (the app passes expo-crypto), so this package
 * stays free of Expo. Everything here is pure apart from those calls.
 */

/** The secure-storage key the app keeps the receipt under (one per phone). */
export const deletionReceiptStorageKey = 'tothe100.account-deletion-receipt.v1'

/**
 * How long a `pending` from `account-deletion-status` can still change (architecture 5.4.2 section 6; Dr. Fatima's
 * ruling 7.4 E): the first request may still be running for a while after it left (edge functions stop after a few
 * minutes). After this, `pending` is final: the account still exists and the delete did not run.
 */
export const deletionReceiptSettledMs = 60 * 60 * 1000

/** What the phone stores. `userId`: the account the deletion is for; a receipt for another account is never used. */
export type StoredDeletionReceipt = { receipt: string; userId: string; createdAt: string }

/** Secure storage for the one receipt. `save` must throw when the write did not succeed (then nothing is sent). */
export type DeletionReceiptStore = {
  read: () => Promise<StoredDeletionReceipt | null>
  save: (receipt: StoredDeletionReceipt) => Promise<void>
  remove: () => Promise<void>
}

/** The app's crypto: `expo-crypto`'s getRandomBytesAsync and a SHA-256 over bytes. */
export type DeletionReceiptCrypto = {
  randomBytes: (length: number) => Uint8Array | Promise<Uint8Array>
  sha256: (data: Uint8Array) => Promise<Uint8Array>
}

const receiptBytes = 32
const receiptPattern = /^[A-Za-z0-9_-]{43}$/

const base64UrlAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** base64url without padding (RFC 4648 section 5). */
export const base64UrlEncode = (bytes: Uint8Array): string => {
  let out = ''
  for (let index = 0; index < bytes.length; index += 3) {
    const chunk = ((bytes[index] ?? 0) << 16) | ((bytes[index + 1] ?? 0) << 8) | (bytes[index + 2] ?? 0)
    const chars = Math.min(4, Math.ceil(((bytes.length - index) * 8) / 6))
    for (let char = 0; char < chars; char += 1) out += base64UrlAlphabet[(chunk >> (18 - 6 * char)) & 63]
  }
  return out
}

/** True for a receipt of the right shape: 43 base64url characters (32 bytes). */
export const isDeletionReceipt = (value: unknown): value is string => typeof value === 'string' && receiptPattern.test(value)

/** A new receipt: 32 random bytes, base64url (43 characters). Throws if the app's random source gives fewer bytes. */
export const createDeletionReceipt = async (crypto: DeletionReceiptCrypto): Promise<string> => {
  const bytes = await crypto.randomBytes(receiptBytes)
  if (bytes.length !== receiptBytes) throw new Error('The random source returned the wrong number of bytes')
  return base64UrlEncode(bytes)
}

/** What `delete-account` gets as `receiptHash`: lowercase hex SHA-256 of the receipt's UTF-8 bytes (the server's too). */
export const deletionReceiptHash = async (receipt: string, crypto: DeletionReceiptCrypto): Promise<string> => {
  const digest = await crypto.sha256(new TextEncoder().encode(receipt))
  if (digest.length !== 32) throw new Error('SHA-256 must return 32 bytes')
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The stored JSON back to a receipt; null for anything malformed (treated as no receipt). */
export const parseStoredDeletionReceipt = (text: string | null): StoredDeletionReceipt | null => {
  if (text === null) return null
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== 'object' || value === null) return null
    const { receipt, userId, createdAt } = value as Record<string, unknown>
    if (!isDeletionReceipt(receipt) || typeof userId !== 'string' || userId === '' || typeof createdAt !== 'string') return null
    return { receipt, userId, createdAt }
  } catch {
    return null
  }
}

/**
 * The store over a key-value secure store (platform-auth's `expoSecureKeyValueStore` fits: `getItem`, `setItem`,
 * `removeItem`). The app's store must keep the item on this device only and out of backups.
 */
export const createKeyValueDeletionReceiptStore = (store: {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}): DeletionReceiptStore => ({
  read: async () => parseStoredDeletionReceipt(await store.getItem(deletionReceiptStorageKey)),
  save: (receipt) => store.setItem(deletionReceiptStorageKey, JSON.stringify(receipt)),
  remove: () => store.removeItem(deletionReceiptStorageKey),
})

// The decision table (architecture 5.4.1, "Phone decision table"; W9: never "nothing was changed" unless it's true) ------

/** How `delete-account` answered. `unauthorized`: 401. `failed`: 503 or another 4xx (step 1 rolled back). */
export type DeleteAccountAnswer = 'deleted' | 'unauthorized' | 'failed' | 'noAnswer'

/**
 * How `account-deletion-status` answered for a receipt the phone registered before it sent the delete (Dr. Fatima's
 * ruling 7.4 E). `deleted`: that request deleted the account's data. `pending`: the account still exists and its data
 * was not deleted (yet: the request may still be running while the receipt is young). `notFound`: the account's data is
 * gone, by this request (its record purged after 1 year) or by another phone; the registration went with the account.
 * `noAnswer`: no answer, or a 5xx.
 */
export type DeletionStatusAnswer = 'deleted' | 'pending' | 'notFound' | 'noAnswer'

/**
 * One session refresh before a wipe on `notFound` (Dr. Fatima's receipt check C2). A live account's registration is
 * never deleted by the server, so `notFound` already means "gone"; the refresh is a safety net before a wipe (a restore,
 * an operator mistake). `refreshed`: the refresh worked for the bound owner, so the account exists. `refused`: Auth refused it. `noSession`: no session on this phone (or one for another account). `noAnswer`:
 * no answer or a time-out; it can't be told.
 */
export type SessionCheck = 'refreshed' | 'refused' | 'noSession' | 'noAnswer'

export type AccountDeletionSituation =
  /** The first "Delete": the receipt could not be saved (or registered), so no delete was sent. */
  | { kind: 'receiptSaveFailed' }
  /** `delete-account` answered. `attempt`: `first` (a new receipt) or `retry` (with the stored one, after `notFound`). */
  | { kind: 'deleteAnswered'; attempt: 'first' | 'retry'; answer: DeleteAccountAnswer }
  /**
   * `account-deletion-status` answered, on "Try again" (`retry`) or at app start or return to the foreground
   * (`appStart`). `settled`: the receipt is older than `deletionReceiptSettledMs`, so `pending` is final.
   */
  | { kind: 'statusAnswered'; trigger: 'retry' | 'appStart'; answer: DeletionStatusAnswer; settled: boolean }
  /** After `notFound`: the one session refresh answered (C2). */
  | { kind: 'sessionChecked'; trigger: 'retry' | 'appStart'; session: SessionCheck }

/**
 * `wipe`: the account is gone; wipe the phone, then onboarding. `failed`: nothing was changed (true). `unknown`: the
 * account may be deleted; keep the receipt and offer "Try again". `sendDelete`: send `delete-account` again with the
 * same receipt hash. `nothing`: app start only; it can't be told yet: start as normal, the receipt stays.
 * `stillPending`: app start only; the account still exists and the delete did not run: keep the data and the receipt
 * and show the unknown state again (never keep the data silently: Dr. Fatima's ruling 7.4 E).
 * `checkSession`: the status said `notFound`; refresh the session once before wiping (C2).
 * `registerAndSend`: "Try again" only; the account exists and its registration is gone: register the same receipt
 * again (idempotent), then send the delete with it.
 */
export type AccountDeletionDecision =
  | 'wipe'
  | 'failed'
  | 'unknown'
  | 'sendDelete'
  | 'nothing'
  | 'stillPending'
  | 'checkSession'
  | 'registerAndSend'

/** One row of the table per situation. Pure: the flows in accountData.ts call it for every answer. */
export const decideAccountDeletion = (situation: AccountDeletionSituation): AccountDeletionDecision => {
  switch (situation.kind) {
    case 'receiptSaveFailed':
      return 'failed'
    case 'deleteAnswered':
      if (situation.answer === 'deleted') return 'wipe'
      if (situation.answer === 'failed') return 'failed'
      if (situation.answer === 'noAnswer') return 'unknown'
      // 401. First request: refused before anything ran, no receipt recorded (E23: `failed`, reason auth). A retry:
      // another phone may have deleted the account, and the session is gone either way.
      return situation.attempt === 'first' ? 'failed' : 'unknown'
    case 'sessionChecked':
      // A refresh that works proves the account exists: never wipe then. A refused one, or no session, leaves the
      // status's word; no answer can't tell.
      if (situation.session === 'refused' || situation.session === 'noSession') return 'wipe'
      if (situation.session === 'noAnswer') return situation.trigger === 'retry' ? 'unknown' : 'nothing'
      return situation.trigger === 'retry' ? 'registerAndSend' : 'stillPending'
    case 'statusAnswered':
      if (situation.answer === 'deleted') return 'wipe'
      // `notFound` means the account's data is gone: every receipt is registered with the live account before the
      // delete is sent, and that registration is deleted with the account's data. The session refresh first is a
      // safety net before the wipe (C2).
      if (situation.answer === 'notFound') return 'checkSession'
      if (situation.answer === 'noAnswer') return situation.trigger === 'retry' ? 'unknown' : 'nothing'
      // `pending`: the account is there and nothing was deleted. "Try again" sends the delete again (same receipt);
      // at start, a young receipt may still be running, an old one is final and the unknown state is shown again.
      if (situation.trigger === 'retry') return 'sendDelete'
      return situation.settled ? 'stillPending' : 'nothing'
  }
}
