import { describe, expect, it, vi } from 'vitest'
import { buildKeyPragma, databaseKeyStorageKey, getOrCreateDatabaseKey } from './databaseKey'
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

describe('getOrCreateDatabaseKey', () => {
  it('creates a 256-bit hex key on first launch and stores it', async () => {
    const store = createMemoryStore()

    const key = await getOrCreateDatabaseKey(store, sequentialBytes)

    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(key.startsWith('000102030405')).toBe(true)
    expect(store.values.get(databaseKeyStorageKey)).toBe(key)
  })

  it('returns the stored key without generating a new one', async () => {
    const existing = 'ab'.repeat(32)
    const store = createMemoryStore({ [databaseKeyStorageKey]: existing })
    const randomBytes = vi.fn(sequentialBytes)

    expect(await getOrCreateDatabaseKey(store, randomBytes)).toBe(existing)
    expect(randomBytes).not.toHaveBeenCalled()
  })

  it('throws instead of replacing a malformed stored key', async () => {
    const store = createMemoryStore({ [databaseKeyStorageKey]: 'not-a-key' })

    await expect(getOrCreateDatabaseKey(store, sequentialBytes)).rejects.toMatchObject({ code: 'invalidStoredKey' })
    expect(store.values.get(databaseKeyStorageKey)).toBe('not-a-key')
  })

  it('throws when the random source returns too few bytes', async () => {
    await expect(getOrCreateDatabaseKey(createMemoryStore(), () => new Uint8Array(8))).rejects.toMatchObject({
      code: 'invalidStoredKey',
    })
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
