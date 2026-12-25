/**
 * @jest-environment node
 */
import { carriedHealthEraseKey, carriedHealthEraseState, carryHealthErase, dropCarriedHealthErase, mayCarryHealthErase, readCarriedHealthErase } from './carriedHealthErase'

const memoryStore = () => {
  const items = new Map<string, string>()
  return {
    items,
    getItem: async (key: string) => items.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      items.set(key, value)
    },
    removeItem: async (key: string) => {
      items.delete(key)
    },
  }
}

const tap = { requestedAt: '2026-11-30T09:00:00.000Z', knownEpoch: 1 }

describe('carried health erase (F15 E2, the offline-erase gap)', () => {
  it('keeps one entry per account, with the later erase, its time and its request id', async () => {
    const store = memoryStore()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a', ...tap })
    await carryHealthErase(store, { owner: 'b', at: '2026-12-02T10:00:00.000Z', requestId: 'request-b', ...tap })
    await carryHealthErase(store, { owner: 'a', at: '2026-11-30T10:00:00.000Z', requestId: 'request-earlier', ...tap })

    expect(await readCarriedHealthErase(store, 'a')).toEqual({ owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a', ...tap })
    expect(await readCarriedHealthErase(store, 'b')).toEqual({ owner: 'b', at: '2026-12-02T10:00:00.000Z', requestId: 'request-b', ...tap })
    expect(await readCarriedHealthErase(store, 'c')).toBeNull()
  })

  it('dropping the last entry removes the key; dropping one that is not there changes nothing', async () => {
    const store = memoryStore()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a', ...tap })
    await dropCarriedHealthErase(store, 'b')
    expect(await readCarriedHealthErase(store, 'a')).not.toBeNull()
    await dropCarriedHealthErase(store, 'a')
    expect(store.items.has(carriedHealthEraseKey)).toBe(false)
  })

  // RF-183: decides whether a text may say that deleting the app helps.
  it('may be waiting: an entry of any account, a damaged value, or storage that can’t be read', async () => {
    const store = memoryStore()
    expect(await mayCarryHealthErase(store)).toBe(false)
    await carryHealthErase(store, { owner: 'someone else', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a', ...tap })
    expect(await mayCarryHealthErase(store)).toBe(true)
    await dropCarriedHealthErase(store, 'someone else')
    expect(await mayCarryHealthErase(store)).toBe(false)
    for (const damaged of ['not json', '', '{}', 'null', '[{"owner":"a"}]']) {
      store.items.set(carriedHealthEraseKey, damaged)
      expect(await mayCarryHealthErase(store)).toBe(true)
      expect(await carriedHealthEraseState(store)).toBe('unknown')
    }
    store.items.set(carriedHealthEraseKey, '[]')
    expect(await mayCarryHealthErase(store)).toBe(false)
    expect(await mayCarryHealthErase({ getItem: async () => Promise.reject(new Error('keychain')) })).toBe(true)
  })

  it('reads an unreadable or foreign value as nothing carried, and a new carry replaces it', async () => {
    const store = memoryStore()
    store.items.set(carriedHealthEraseKey, 'not json')
    expect(await readCarriedHealthErase(store, 'a')).toBeNull()
    store.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'a', at: 'yesterday' }, { owner: 7 }, 'x']))
    expect(await readCarriedHealthErase(store, 'a')).toBeNull()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a', ...tap })
    expect(JSON.parse(store.items.get(carriedHealthEraseKey) ?? '')).toEqual([{ owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a', ...tap }])
  })

  it('keeps an entry an app version before the request ids and tap times stored (RF-129, RF-132)', async () => {
    const store = memoryStore()
    store.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'a', at: '2026-12-01T10:00:00.000Z' }]))
    expect(await readCarriedHealthErase(store, 'a')).toEqual({ owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: null, requestedAt: null, knownEpoch: null })
  })

  it('has no time limit: an entry older than a year is still there (Dr. Fatima, 22 Dec 2026)', async () => {
    const store = memoryStore()
    const old = { owner: 'a', at: '2024-11-01T10:00:00.000Z', requestId: 'request-a', ...tap }
    await carryHealthErase(store, old)
    await carryHealthErase(store, { owner: 'b', at: '2026-12-01T10:00:00.000Z', requestId: 'request-b', ...tap })
    expect(await readCarriedHealthErase(store, 'a')).toEqual(old)
  })
})
