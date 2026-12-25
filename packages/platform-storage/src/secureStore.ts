import { getRandomBytes } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { StorageError } from './StorageError'
import type { SecureKeyStore } from './types'

// Keychain item is never synced to iCloud or restored to another device; Android uses the Keystore.
const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
}

// Android only (RF-191, Hirao's review). When the Keystore has a short fault, Android says "no such key" instead of
// failing. expo-secure-store then deletes the item it was asked for and answers null, and on a write it makes a new
// Keystore key, which makes every other item unreadable. So a test value goes first, under a Keystore key of its own:
// only when it comes back is the real item touched. A fault that starts between the test and the real call still gets
// through; nothing in JavaScript can close that gap.
// The two kinds of test have their own Keystore keys, because a test that waits must not meet one that doesn't.
const testOptions = (keychainService: string): SecureStore.SecureStoreOptions => ({ ...secureStoreOptions, keychainService })
const testKey = 'tothe100.keystore-test.v1'
const waitingTest = testOptions('tothe100.keystore-test')
const immediateTest = testOptions('tothe100.keystore-test-now')

const newTestValue = (): string => Array.from(getRandomBytes(16), (byte) => byte.toString(16).padStart(2, '0')).join('')

const assertSame = (written: string, read: string | null): void => {
  if (read !== written) throw new StorageError('secureStoreUnavailable', 'The Android Keystore did not give a test value back')
}

// Taken here once: react-native loads it on first use, and a late session refresh in a test would do that after its end.
const platform = Platform

// One test at a time: two would overwrite each other's value.
let lastTest: Promise<void> = Promise.resolve()

const assertKeystoreWorks = (): Promise<void> => {
  if (platform.OS !== 'android') return Promise.resolve()
  const test = lastTest.then(async () => {
    const value = newTestValue()
    await SecureStore.setItemAsync(testKey, value, waitingTest)
    assertSame(value, await SecureStore.getItemAsync(testKey, waitingTest))
  })
  lastTest = test.catch(() => undefined)
  return test
}

const assertKeystoreWorksNow = (): void => {
  if (platform.OS !== 'android') return
  const value = newTestValue()
  SecureStore.setItem(testKey, value, immediateTest)
  assertSame(value, SecureStore.getItem(testKey, immediateTest))
}

/** The app's secure storage, for every item in it. A read or a write rejects when the store doesn't work right now, so
 * null always means that there is no such item. */
export const expoSecureKeyStore: SecureKeyStore = {
  getItem: async (key) => {
    await assertKeystoreWorks()
    return SecureStore.getItemAsync(key, secureStoreOptions)
  },
  setItem: async (key, value) => {
    await assertKeystoreWorks()
    await SecureStore.setItemAsync(key, value, secureStoreOptions)
  },
  // Never uses the Keystore.
  removeItem: (key) => SecureStore.deleteItemAsync(key, secureStoreOptions),
}

/**
 * A synchronous read from the same store, for a small value a screen needs on its first frame (the Need help country,
 * need-help.md 11.1). It blocks the JavaScript thread for one keychain read, on Android with the test before it; use it
 * once and keep the value in memory. Throws when the store doesn't work right now.
 */
export const readSecureItemNow = (key: string): string | null => {
  assertKeystoreWorksNow()
  return SecureStore.getItem(key, secureStoreOptions)
}
