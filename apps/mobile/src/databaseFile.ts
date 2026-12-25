import { databaseFolderUri } from '@tothe100/platform-storage'
import { requireOptionalNativeModule } from 'expo'
import { File } from 'expo-file-system'
import { Platform } from 'react-native'

// The app's own iPhone module, in `modules/export-share-sheet` (RF-191).
type BackupExclusionModule = { excludeFolder: (uri: string) => Promise<void> }

/** Whether the database file is on the phone. */
export const databaseExists = (name: string): boolean => new File(databaseFolderUri(), name).exists

/**
 * iPhone: leaves the database's folder, with the `-wal` and `-shm` files, out of iCloud and computer backups. Its key never
 * goes to another phone, so a copy there could not be opened. On every start, before the database opens. Never throws: the
 * app opens all the same, and the log says only that it failed. Android has backups off for the whole app (app.config.ts).
 */
export const keepDatabaseOutOfBackups = async (): Promise<void> => {
  if (Platform.OS !== 'ios') return
  try {
    const module = requireOptionalNativeModule<BackupExclusionModule>('BackupExclusion')
    if (!module) throw new Error('Not in this build')
    await module.excludeFolder(databaseFolderUri())
  } catch {
    // Not the error: it can name the folder.
    console.warn('[storage] The database could not be left out of backups')
  }
}
