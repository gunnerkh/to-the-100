/**
 * @jest-environment node
 */
import { carriedHealthEraseKey, carryHealthErase, dropCarriedHealthErase, readCarriedHealthErase } from './carriedHealthErase'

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

describe('carried health erase (F15 E2, the offline-erase gap)', () => {
  it('keeps one entry per account, with the later erase time', async () => {
    const store = memoryStore()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z' })
    await carryHealthErase(store, { owner: 'b', at: '2026-12-02T10:00:00.000Z' })
    await carryHealthErase(store, { owner: 'a', at: '2026-11-30T10:00:00.000Z' })

    expect(await readCarriedHealthErase(store, 'a')).toEqual({ owner: 'a', at: '2026-12-01T10:00:00.000Z' })
    expect(await readCarriedHealthErase(store, 'b')).toEqual({ owner: 'b', at: '2026-12-02T10:00:00.000Z' })
    expect(await readCarriedHealthErase(store, 'c')).toBeNull()
  })

  it('dropping the last entry removes the key; dropping one that is not there changes nothing', async () => {
    const store = memoryStore()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z' })
    await dropCarriedHealthErase(store, 'b')
    expect(await readCarriedHealthErase(store, 'a')).not.toBeNull()
    await dropCarriedHealthErase(store, 'a')
    expect(store.items.has(carriedHealthEraseKey)).toBe(false)
  })

  it('reads an unreadable or foreign value as nothing carried, and a new carry replaces it', async () => {
    const store = memoryStore()
    store.items.set(carriedHealthEraseKey, 'not json')
    expect(await readCarriedHealthErase(store, 'a')).toBeNull()
    store.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'a', at: 'yesterday' }, { owner: 7 }, 'x']))
    expect(await readCarriedHealthErase(store, 'a')).toBeNull()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z' })
    expect(JSON.parse(store.items.get(carriedHealthEraseKey) ?? '')).toEqual([{ owner: 'a', at: '2026-12-01T10:00:00.000Z' }])
  })
})
