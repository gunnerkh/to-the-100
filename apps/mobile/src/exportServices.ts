import { exportLocalData, expoSecureKeyStore, readFirstScoreMark, readLastAppOpenDay } from '@tothe100/platform-storage'
import { serverExportSection } from '@tothe100/platform-sync'
import Constants from 'expo-constants'
import { Directory, File, Paths } from 'expo-file-system'
import type { AccountGate } from './accountGate'
import { readAppLockSetting } from './appLock'
import { buildExportDocument, checkInTimeFrom, createExportMyData, type ExportDocument, type ExportMyData } from './exportFlow'
import { closeExportShareSheet, endAbandonedExportShare, shareExportFile } from './exportShareSheet'
import { readNeedHelpCountry, type NeedHelpCountryStore } from './needHelp'
import type { ExportSources } from './sync'

// The app's wiring for "Export my data" (F15 plan 4) over Expo's file system and share sheet. The rules are in
// exportFlow.ts.

// The cache folder: not backed up on iOS (Android backups are off), and the system may clear it. iOS file protection
// `complete` (plan 4) has no expo-file-system option. TODO(Sulaman): the app-wide entitlement
// `com.apple.developer.default-data-protection` = `NSFileProtectionComplete` in the iOS entitlements covers this file
// too; it waits for the Apple developer account (separate PR, Hirao's #147 review).
const exportFolder = (): Directory => new Directory(Paths.cache, 'export')

let folderClears = 0

/** Empties the export folder: on every app start (E14), and in `endExport`. A running export then makes no file. Never throws. */
export const clearExportFolder = async (): Promise<void> => {
  folderClears += 1
  try {
    const folder = exportFolder()
    if (folder.exists) folder.delete()
  } catch {
    // Nothing to tell the person; the next start tries again.
  }
}

/**
 * For when what an export holds must go: every wipe (E15) and every health erase (RF-178). The file goes first, so a sheet
 * that stays open has nothing to give, and then the sheet (RF-138), which nobody waits for. Never throws.
 */
export const endExport = async (): Promise<void> => {
  await clearExportFolder()
  closeExportShareSheet()
}

const writeExportFile = async (name: string, contents: string): Promise<string> => {
  const folder = exportFolder()
  folder.create({ idempotent: true, intermediates: true })
  const file = new File(folder, name)
  if (file.exists) file.delete()
  file.create()
  file.write(contents)
  return file.uri
}

const removeExportFile = async (uri: string): Promise<void> => {
  const file = new File(uri)
  if (file.exists) file.delete()
}

const appVersion = (): string => {
  const version = Constants.expoConfig?.version ?? '0.0.0'
  const build = Constants.expoConfig?.ios?.buildNumber ?? Constants.expoConfig?.android?.versionCode
  return build === undefined ? version : `${version} (${build})`
}

/**
 * The whole file: the phone's tables, the phone-only settings (app lock, Need help country, check-in time; architecture
 * 5.4.2 section 8a), the first-score mark while it exists (RF-100), the last app-open day while it exists (RF-53) and the server section (allowed with health off,
 * E13). `secureStore` is for tests.
 */
export const createBuildExportDocument =
  (openSources: () => Promise<ExportSources>, secureStore: Pick<NeedHelpCountryStore, 'getItem'> = expoSecureKeyStore) =>
  async (): Promise<ExportDocument> => {
    const { db, invoke } = await openSources()
    const [tables, serverSection, appLock, needHelpCountry, firstScoreSeenDay, lastOpenDay] = await Promise.all([
      exportLocalData(db),
      serverExportSection({ invoke }),
      readAppLockSetting(secureStore),
      readNeedHelpCountry(secureStore),
      readFirstScoreMark(db),
      readLastAppOpenDay(db),
    ])
    const settings = { appLock, needHelpCountry, checkInTime: checkInTimeFrom(tables) }
    return buildExportDocument({ tables, serverSection, settings, firstScoreSeenDay, lastOpenDay, appVersion: appVersion(), now: new Date() })
  }

/**
 * Export my data for this app. `confirmIdentity` is app lock's check with the prompt's reason already given. Only the
 * Me → Privacy and data Export row starts it (Dr. Fatima H6), with `me.privacy.export.authReason` as the reason.
 */
export const createAppExportMyData = (
  openSources: () => Promise<ExportSources>,
  confirmIdentity: () => Promise<boolean>,
  gate: Pick<AccountGate, 'run' | 'state' | 'onChange'>,
): ExportMyData =>
  createExportMyData({
    gate,
    confirmIdentity,
    buildDocument: createBuildExportDocument(openSources),
    writeFile: writeExportFile,
    share: shareExportFile,
    closeShare: closeExportShareSheet,
    endAbandonedShare: endAbandonedExportShare,
    folderClears: () => folderClears,
    removeFile: removeExportFile,
    now: () => new Date(),
  })
