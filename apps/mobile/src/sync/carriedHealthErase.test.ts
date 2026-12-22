/**
 * @jest-environment node
 */
import { carriedHealthEraseKey, carriedHealthEraseMaxAgeMs, carryHealthErase, dropCarriedHealthErase, readCarriedHealthErase } from './carriedHealthErase'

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

const now = new Date('2026-12-07T10:00:00.000Z')

describe('carried health erase (F15 E2, the offline-erase gap)', () => {
  it('keeps one entry per account, with the later erase, its time and its request id', async () => {
    const store = memoryStore()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a' }, now)
    await carryHealthErase(store, { owner: 'b', at: '2026-12-02T10:00:00.000Z', requestId: 'request-b' }, now)
    await carryHealthErase(store, { owner: 'a', at: '2026-11-30T10:00:00.000Z', requestId: 'request-earlier' }, now)

    expect(await readCarriedHealthErase(store, 'a', now)).toEqual({ owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a' })
    expect(await readCarriedHealthErase(store, 'b', now)).toEqual({ owner: 'b', at: '2026-12-02T10:00:00.000Z', requestId: 'request-b' })
    expect(await readCarriedHealthErase(store, 'c', now)).toBeNull()
  })

  it('dropping the last entry removes the key; dropping one that is not there changes nothing', async () => {
    const store = memoryStore()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a' }, now)
    await dropCarriedHealthErase(store, 'b', now)
    expect(await readCarriedHealthErase(store, 'a', now)).not.toBeNull()
    await dropCarriedHealthErase(store, 'a', now)
    expect(store.items.has(carriedHealthEraseKey)).toBe(false)
  })

  it('reads an unreadable or foreign value as nothing carried, and a new carry replaces it', async () => {
    const store = memoryStore()
    store.items.set(carriedHealthEraseKey, 'not json')
    expect(await readCarriedHealthErase(store, 'a', now)).toBeNull()
    store.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'a', at: 'yesterday' }, { owner: 7 }, 'x']))
    expect(await readCarriedHealthErase(store, 'a', now)).toBeNull()
    await carryHealthErase(store, { owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a' }, now)
    expect(JSON.parse(store.items.get(carriedHealthEraseKey) ?? '')).toEqual([{ owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: 'request-a' }])
  })

  it('keeps an entry an app version before the request ids stored (RF-129)', async () => {
    const store = memoryStore()
    store.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'a', at: '2026-12-01T10:00:00.000Z' }]))
    expect(await readCarriedHealthErase(store, 'a', now)).toEqual({ owner: 'a', at: '2026-12-01T10:00:00.000Z', requestId: null })
  })

  it('expires 1 year after the erase, as the deletion receipts do (Dr. Fatima, #261), and is then removed', async () => {
    const store = memoryStore()
    const at = '2026-12-01T10:00:00.000Z'
    await carryHealthErase(store, { owner: 'a', at, requestId: 'request-a' }, now)
    const lastDay = new Date(Date.parse(at) + carriedHealthEraseMaxAgeMs)
    expect(await readCarriedHealthErase(store, 'a', lastDay)).toEqual({ owner: 'a', at, requestId: 'request-a' })

    const dayAfter = new Date(lastDay.getTime() + 1)
    expect(await readCarriedHealthErase(store, 'a', dayAfter)).toBeNull()
    expect(store.items.has(carriedHealthEraseKey)).toBe(false)
  })

  it('an expired entry of one account goes; the other account keeps its own', async () => {
    const store = memoryStore()
    store.items.set(
      carriedHealthEraseKey,
      JSON.stringify([
        { owner: 'old', at: '2025-11-01T10:00:00.000Z' },
        { owner: 'new', at: '2026-12-01T10:00:00.000Z', requestId: 'request-new' },
      ]),
    )
    expect(await readCarriedHealthErase(store, 'new', now)).toEqual({ owner: 'new', at: '2026-12-01T10:00:00.000Z', requestId: 'request-new' })
    expect(JSON.parse(store.items.get(carriedHealthEraseKey) ?? '')).toEqual([{ owner: 'new', at: '2026-12-01T10:00:00.000Z', requestId: 'request-new' }])
  })
})
