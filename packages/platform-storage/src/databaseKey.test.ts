import { describe, expect, it, vi } from 'vitest'
import { buildKeyPragma, databaseKeyStorageKey, getOrCreateDatabaseKey, readUsableDatabaseKey } from './databaseKey'
import type { SecureKeyStore } from './types'

const createMemoryStore = (initial: Record<string, string> = {}): SecureKeyStore & { values: Map<string, string> } => {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value)
    },
    removeItem: async (key) => {
      values.delete(key)
    },
  }
}

const sequentialBytes = (byteCount: number): Uint8Array => Uint8Array.from({ length: byteCount }, (_, index) => index)

const noDatabase = () => false

describe('getOrCreateDatabaseKey', () => {
  it('creates a 256-bit hex key on first launch and stores it', async () => {
    const store = createMemoryStore()

    const key = await getOrCreateDatabaseKey(store, sequentialBytes, noDatabase)

    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(key.startsWith('000102030405')).toBe(true)
    expect(store.values.get(databaseKeyStorageKey)).toBe(key)
  })

  it('returns the stored key without generating a new one', async () => {
    const existing = 'ab'.repeat(32)
    const store = createMemoryStore({ [databaseKeyStorageKey]: existing })
    const randomBytes = vi.fn(sequentialBytes)

    expect(await getOrCreateDatabaseKey(store, randomBytes, noDatabase)).toBe(existing)
    expect(randomBytes).not.toHaveBeenCalled()
  })

  it('throws instead of replacing a malformed stored key', async () => {
    const store = createMemoryStore({ [databaseKeyStorageKey]: 'not-a-key' })

    await expect(getOrCreateDatabaseKey(store, sequentialBytes, noDatabase)).rejects.toMatchObject({ code: 'invalidStoredKey' })
    expect(store.values.get(databaseKeyStorageKey)).toBe('not-a-key')
  })

  // RF-191: a phone restored from a backup.
  it('no key but a database: says so, and stores no new key that could never open it', async () => {
    const store = createMemoryStore()
    const randomBytes = vi.fn(sequentialBytes)

    await expect(getOrCreateDatabaseKey(store, randomBytes, () => true)).rejects.toMatchObject({ code: 'keyMissing' })
    expect(store.values.size).toBe(0)
    expect(randomBytes).not.toHaveBeenCalled()
  })

  it('a store that can not be read right now is never "missing"', async () => {
    const busy = new Error('User interaction is not allowed')
    const store = { ...createMemoryStore(), getItem: async () => Promise.reject(busy) }

    await expect(getOrCreateDatabaseKey(store, sequentialBytes, () => true)).rejects.toBe(busy)
    await expect(readUsableDatabaseKey(store)).rejects.toBe(busy)
  })

  it('a missing key and one in the wrong format are both not usable', async () => {
    const withKey = (key: string) => createMemoryStore({ [databaseKeyStorageKey]: key })
    expect(await readUsableDatabaseKey(createMemoryStore())).toBeNull()
    expect(await readUsableDatabaseKey(withKey('not-a-key'))).toBeNull()
    expect(await readUsableDatabaseKey(withKey('ab'.repeat(32)))).toBe('ab'.repeat(32))
  })

  // Not `invalidStoredKey`: that one leads to the offer to delete (MOB-006).
  it('throws its own code when the random source returns too few bytes, and stores nothing', async () => {
    const store = createMemoryStore()
    await expect(getOrCreateDatabaseKey(store, () => new Uint8Array(8), noDatabase)).rejects.toMatchObject({ code: 'randomSourceFailed' })
    expect(store.values.size).toBe(0)
  })
})

describe('buildKeyPragma', () => {
  it('uses the SQLCipher raw key syntax', () => {
    expect(buildKeyPragma('0f'.repeat(32))).toBe(`PRAGMA key = "x'${'0f'.repeat(32)}'"`)
  })

  it('rejects anything that could break out of the statement', () => {
    expect(() => buildKeyPragma(`${'0'.repeat(62)}'"`)).toThrow()
  })
})
