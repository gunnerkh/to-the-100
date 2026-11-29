import type { SecureKeyValueStore, SessionStorage } from './types'

// expo-secure-store warns above 2048 bytes and older iOS versions can refuse larger Keychain items.
// A Supabase session (access token, refresh token, user) is often bigger, so it is split.
export const defaultChunkSize = 1800

const countKey = (key: string) => `${key}.count`
const chunkKey = (key: string, index: number) => `${key}.${index}`

const readCount = async (store: SecureKeyValueStore, key: string): Promise<number> => {
  const raw = await store.getItem(countKey(key))
  const count = raw === null ? 0 : Number(raw)
  return Number.isInteger(count) && count > 0 ? count : 0
}

const removeChunks = async (store: SecureKeyValueStore, key: string, from: number, to: number) => {
  for (let index = from; index < to; index += 1) await store.removeItem(chunkKey(key, index))
}

/**
 * Session storage for Supabase Auth on top of a secure key-value store. Values are split into
 * chunks of `chunkSize` characters, and the chunk count is written last. A value with a missing
 * chunk reads as `null`, which Supabase treats as signed out.
 */
export const createChunkedSessionStorage = (store: SecureKeyValueStore, chunkSize = defaultChunkSize): SessionStorage => {
  if (!Number.isInteger(chunkSize) || chunkSize < 1) throw new RangeError('chunkSize must be a positive integer')

  return {
    getItem: async (key) => {
      const count = await readCount(store, key)
      if (count === 0) return null
      const parts: string[] = []
      for (let index = 0; index < count; index += 1) {
        const part = await store.getItem(chunkKey(key, index))
        if (part === null) return null
        parts.push(part)
      }
      return parts.join('')
    },
    setItem: async (key, value) => {
      const previous = await readCount(store, key)
      const count = Math.max(1, Math.ceil(value.length / chunkSize))
      for (let index = 0; index < count; index += 1) {
        await store.setItem(chunkKey(key, index), value.slice(index * chunkSize, (index + 1) * chunkSize))
      }
      await store.setItem(countKey(key), String(count))
      await removeChunks(store, key, count, previous)
    },
    removeItem: async (key) => {
      const count = await readCount(store, key)
      await store.removeItem(countKey(key))
      await removeChunks(store, key, 0, count)
    },
  }
}
