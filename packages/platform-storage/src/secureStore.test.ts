import { beforeEach, describe, expect, it, vi } from 'vitest'
import { expoSecureKeyStore, readSecureItemNow } from './secureStore'

// expo-secure-store on Android, as in its source (58.0.4): in a Keystore fault a read deletes the item and answers null.
const phone = vi.hoisted(() => ({
  platform: { OS: 'android' },
  items: new Map<string, string>(),
  calls: [] as string[],
  storageClasses: [] as unknown[],
  isFaulty: false,
}))

type Options = { keychainService?: string; keychainAccessible?: unknown }
const itemName = (key: string, options?: Options) => `${options?.keychainService ?? 'default'}/${key}`

vi.mock('react-native', () => ({ Platform: phone.platform }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => crypto.getRandomValues(new Uint8Array(length)) }))
vi.mock('expo-secure-store', () => {
  const read = (key: string, options?: Options) => {
    phone.storageClasses.push(options?.keychainAccessible)
    const name = itemName(key, options)
    phone.calls.push(`read ${name}`)
    if (phone.isFaulty) phone.items.delete(name)
    return phone.items.get(name) ?? null
  }
  const write = (key: string, value: string, options?: Options) => {
    phone.storageClasses.push(options?.keychainAccessible)
    phone.calls.push(`write ${itemName(key, options)}`)
    phone.items.set(itemName(key, options), value)
  }
  const later = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
  return {
    WHEN_UNLOCKED: 'whenUnlocked',
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'whenUnlockedThisDeviceOnly',
    getItem: read,
    setItem: write,
    getItemAsync: async (...args: Parameters<typeof read>) => {
      await later()
      return read(...args)
    },
    setItemAsync: async (...args: Parameters<typeof write>) => {
      await later()
      write(...args)
    },
    deleteItemAsync: async (key: string) => void phone.items.delete(itemName(key)),
  }
})

const realCalls = () => phone.calls.filter((call) => call.includes('default/'))

beforeEach(() => {
  phone.platform.OS = 'android'
  phone.isFaulty = false
  phone.calls.length = 0
  phone.storageClasses.length = 0
  phone.items.clear()
  phone.items.set('default/key', 'value')
})

describe('secure storage on Android (RF-191)', () => {
  it.each<[string, () => Promise<unknown>]>([
    ['a read', () => expoSecureKeyStore.getItem('key')],
    ['a write', () => expoSecureKeyStore.setItem('key', 'new')],
    ['a read that does not wait', async () => readSecureItemNow('key')],
  ])('%s in a Keystore fault is refused and leaves the item alone', async (_name, use) => {
    phone.isFaulty = true
    await expect(use()).rejects.toMatchObject({ code: 'secureStoreUnavailable' })
    expect(realCalls()).toEqual([])
    expect(phone.items.get('default/key')).toBe('value')

    phone.isFaulty = false
    await use()
    expect(realCalls()).toHaveLength(1)
  })

  it('tests before every read and write, with a value of its own, never next to the real items', async () => {
    await expoSecureKeyStore.getItem('key')
    await expoSecureKeyStore.setItem('key', 'new')
    expect(phone.calls.map((call) => call.replace(/tothe100\.keystore-test\/.*/, 'test'))).toEqual([
      'write test', 'read test', 'read default/key', 'write test', 'read test', 'write default/key',
    ])
  })

  it('calls at the same time don’t spoil each other’s test', async () => {
    const reads = await Promise.all([...Array(5)].map(() => expoSecureKeyStore.getItem('key')))
    expect(reads).toEqual(Array(5).fill('value'))
    expect(readSecureItemNow('key')).toBe('value')
  })

  it('an item that is not there is still null', async () => {
    expect(await expoSecureKeyStore.getItem('other')).toBeNull()
    expect(readSecureItemNow('other')).toBeNull()
  })
})

// Without this class the database key could move to another phone with a backup (the default is WHEN_UNLOCKED).
it.each(['ios', 'android'])('every read and write on %s keeps the item on this phone, readable only when it is unlocked', async (os) => {
  phone.platform.OS = os
  await expoSecureKeyStore.getItem('key')
  await expoSecureKeyStore.setItem('key', 'new')
  readSecureItemNow('key')
  expect(phone.storageClasses).toHaveLength(phone.calls.length)
  expect(new Set(phone.storageClasses)).toEqual(new Set(['whenUnlockedThisDeviceOnly']))
})

it('no test on an iPhone: the Keychain fails by itself', async () => {
  phone.platform.OS = 'ios'
  expect(await expoSecureKeyStore.getItem('key')).toBe('value')
  await expoSecureKeyStore.setItem('key', 'new')
  expect(readSecureItemNow('key')).toBe('new')
  expect(phone.calls).toEqual(['read default/key', 'write default/key', 'read default/key'])
})
