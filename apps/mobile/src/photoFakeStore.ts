import { SQLiteStorage } from 'expo-sqlite/kv-store'
import { appSeedFlags } from './debugSeed'
import { deserializePhotoFake, noPhotoFake, photoFakeFor, serializePhotoFake, type PhotoFake } from './photoFake'

// A small plain file of its own, so it survives a restart and also a wipe (MT-BE-11 restarts after one), and is read
// synchronously, as photo files are deleted. No personal data. Opened on first use only, behind the seed gate.
const storageKey = 'photoFake'

let storage: SQLiteStorage | null = null
const kvStorage = (): SQLiteStorage => {
  storage ??= new SQLiteStorage('tothe100-photo-fake.db')
  return storage
}

const readStoredPhotoFake = (): PhotoFake => {
  try {
    return deserializePhotoFake(kvStorage().getItemSync(storageKey))
  } catch {
    return noPhotoFake
  }
}

export const appPhotoFake = (): PhotoFake => photoFakeFor(appSeedFlags(), readStoredPhotoFake)

export const storePhotoFake = async (fake: PhotoFake): Promise<void> => {
  await kvStorage().setItem(storageKey, serializePhotoFake(fake))
}
