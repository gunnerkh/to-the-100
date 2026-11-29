import { describe, expect, it } from 'vitest'
import { createChunkedSessionStorage } from './chunkedSessionStorage'
import type { SecureKeyValueStore } from './types'

const createMemoryStore = () => {
  const items = new Map<string, string>()
  const store: SecureKeyValueStore = {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => {
      items.set(key, value)
    },
    removeItem: async (key) => {
      items.delete(key)
    },
  }
  return { items, store }
}

describe('createChunkedSessionStorage', () => {
  it('round-trips a value longer than one chunk', async () => {
    const { items, store } = createMemoryStore()
    const storage = createChunkedSessionStorage(store, 10)
    const value = 'x'.repeat(25)

    await storage.setItem('session', value)

    expect(await storage.getItem('session')).toBe(value)
    expect(items.get('session.count')).toBe('3')
    expect([...items.values()].every((item) => item.length <= 10)).toBe(true)
  })

  it('reads a missing value as null', async () => {
    const storage = createChunkedSessionStorage(createMemoryStore().store, 10)
    expect(await storage.getItem('session')).toBeNull()
  })

  it('removes chunks left over from a longer earlier value', async () => {
    const { items, store } = createMemoryStore()
    const storage = createChunkedSessionStorage(store, 10)

    await storage.setItem('session', 'a'.repeat(35))
    await storage.setItem('session', 'b'.repeat(5))

    expect(await storage.getItem('session')).toBe('bbbbb')
    expect([...items.keys()].sort()).toEqual(['session.0', 'session.count'])
  })

  it('stores an empty string as one empty chunk', async () => {
    const storage = createChunkedSessionStorage(createMemoryStore().store, 10)
    await storage.setItem('session', '')
    expect(await storage.getItem('session')).toBe('')
  })

  it('treats a missing chunk as signed out', async () => {
    const { items, store } = createMemoryStore()
    const storage = createChunkedSessionStorage(store, 10)
    await storage.setItem('session', 'c'.repeat(20))
    items.delete('session.1')

    expect(await storage.getItem('session')).toBeNull()
  })

  it('removes every chunk and the count', async () => {
    const { items, store } = createMemoryStore()
    const storage = createChunkedSessionStorage(store, 10)
    await storage.setItem('session', 'd'.repeat(30))
    await storage.setItem('other', 'keep')

    await storage.removeItem('session')

    expect([...items.keys()].sort()).toEqual(['other.0', 'other.count'])
  })

  it('refuses a chunk size below 1', () => {
    expect(() => createChunkedSessionStorage(createMemoryStore().store, 0)).toThrow(RangeError)
  })
})
