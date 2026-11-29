import * as SecureStore from 'expo-secure-store'
import type { SecureKeyValueStore } from './types'

// Same Keychain class as the database key: never synced to iCloud or restored to another device.
// Sync runs only while the app is open, so the session is not needed while the phone is locked.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
}

export const expoSecureKeyValueStore: SecureKeyValueStore = {
  getItem: (key) => SecureStore.getItemAsync(key, options),
  setItem: (key, value) => SecureStore.setItemAsync(key, value, options),
  removeItem: (key) => SecureStore.deleteItemAsync(key, options),
}
