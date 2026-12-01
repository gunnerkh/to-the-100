import Storage from 'expo-sqlite/kv-store'
import { appLockFakeStorageKey, deserializeAppLockFake, serializeAppLockFake, type AppLockFakeLink } from './appLockFake'

// Where the development app lock fake is kept: the app's own key-value file (expo-sqlite), not the Keychain, so it
// survives a restart and Maestro's clearState removes it. Read only behind the seed gate (appLockServices.ts).

export const readStoredAppLockFake = async (): Promise<AppLockFakeLink | null> => {
  try {
    return deserializeAppLockFake(await Storage.getItem(appLockFakeStorageKey))
  } catch {
    return null
  }
}

export const storeAppLockFake = async (link: AppLockFakeLink): Promise<void> => {
  await Storage.setItem(appLockFakeStorageKey, serializeAppLockFake(link))
}
