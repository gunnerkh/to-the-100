import { exportLocalData, expoSecureKeyStore, readFirstScoreMark, readLastAppOpenDay } from '@tothe100/platform-storage'
import { serverExportSection } from '@tothe100/platform-sync'
import Constants from 'expo-constants'
import { Directory, File, Paths } from 'expo-file-system'
import type { AccountGate } from './accountGate'
import { readAppLockSetting } from './appLock'
import { buildExportDocument, checkInTimeFrom, createExportMyData, reminderSettingsFrom, type ExportDocument, type ExportMyData } from './exportFlow'
import { readExtrasEveryDay } from './extrasEveryDay'
import { closeExportShareSheet, endAbandonedExportShare, shareExportFile } from './exportShareSheet'
import { i18n } from './i18n'
import { readLanguageChoice } from './languageChoice'
import { readUnitChoices } from './unitChoice'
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

// True once no file is left in it. False also when that can't be told.
const emptyExportFolder = (): boolean => {
  try {
    const folder = exportFolder()
    if (folder.exists) folder.delete()
    return !folder.exists || folder.list().length === 0
  } catch {
    return false
  }
}

/**
 * Empties the export folder: on every app start (E14), and in `endExport`. A running export then makes no file. Tries twice,
 * as for photos, and answers whether the folder is empty (RF-183). Never throws: the next start tries again.
 */
export const clearExportFolder = async (): Promise<boolean> => {
  folderClears += 1
  return emptyExportFolder() || emptyExportFolder()
}

// The export that runs or was made last can have the server's copy in it: it is being read, or it is in the file.
let mayHoldServerCopy = false

/**
 * For when what an export holds must go: every wipe (E15) and every health erase (RF-178). The file goes first, so a sheet
 * that stays open has nothing to give, and then the sheet (RF-138), which nobody waits for. Never throws.
 *
 * `serverErased`: the server took this phone's own erase, so a server copy read before is old (RF-181). An export without
 * one goes on: it has just sent that erase itself and has read nothing yet, or its file has no server part.
 */
export const endExport = async (cause?: 'serverErased'): Promise<void> => {
  if (cause === 'serverErased' && !mayHoldServerCopy) return
  await clearExportFolder()
  closeExportShareSheet()
}

const writeExportFile = async (name: string, contents: string): Promise<string> => {
  const folder = exportFolder()
  folder.create({ idempotent: true, intermediates: true })
  const file = new File(folder, name)
  if (file.exists) file.delete()
  file.create()
  try {
    // Not `write`: it answers before the file is whole. This also leaves no moment for a wipe or a sign-in halfway.
    file.writeSync(contents)
  } catch (error) {
    // A full phone can leave a part of it. Tries twice, as in `clearExportFolder`.
    void (emptyExportFolder() || emptyExportFolder())
    throw error
  }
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

const eraseSendLimitMs = 5_000

// RF-181: what the server still holds of a deleted health record must not get into the file, so the erase goes first. When
// that fails or takes too long, the server's part stays as it is until counsel has answered L16 (b). An answer that comes
// later ends the export (`endExport`), because its server part may be from before.
const sendErasePromptly = async (sendWaitingErase: () => Promise<unknown>): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, eraseSendLimitMs)
  })
  try {
    await Promise.race([sendWaitingErase().catch(() => undefined), limit])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The whole file: the phone's tables, the phone-only settings (app lock, Need help country, language, units, "Show Extras every day", reminder settings;
 * architecture 5.4.2 sections 8a and 8b), the first-score mark while it exists (RF-100), the last app-open day while it exists (RF-53), the notes in the app's language (RF-224) and the server section (allowed with health off,
 * E13). `secureStore` is for tests.
 */
export const createBuildExportDocument =
  (openSources: () => Promise<ExportSources>, secureStore: Pick<NeedHelpCountryStore, 'getItem'> = expoSecureKeyStore) =>
  async (): Promise<ExportDocument> => {
    const { db, invoke, sendWaitingErase } = await openSources()
    await sendErasePromptly(sendWaitingErase)
    mayHoldServerCopy = invoke !== null
    const [tables, serverSection, appLock, needHelpCountry, language, units, extrasEveryDay, firstScoreSeenDay, lastOpenDay] = await Promise.all([
      exportLocalData(db),
      serverExportSection({ invoke }),
      readAppLockSetting(secureStore),
      readNeedHelpCountry(secureStore),
      readLanguageChoice(secureStore),
      readUnitChoices(secureStore),
      readExtrasEveryDay(secureStore),
      readFirstScoreMark(db),
      readLastAppOpenDay(db),
    ])
    mayHoldServerCopy = serverSection.serverIncluded
    const settings = { appLock, needHelpCountry, checkInTime: checkInTimeFrom(tables), language, weightUnit: units.weight, lengthUnit: units.length, extrasEveryDay, ...reminderSettingsFrom(tables) }
    return buildExportDocument({ tables, translate: (key) => i18n.t(key), serverSection, settings, firstScoreSeenDay, lastOpenDay, appVersion: appVersion(), now: new Date() })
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
    // A new export: what the last one held no longer counts.
    confirmIdentity: () => {
      mayHoldServerCopy = false
      return confirmIdentity()
    },
    buildDocument: createBuildExportDocument(openSources),
    writeFile: writeExportFile,
    share: shareExportFile,
    closeShare: closeExportShareSheet,
    endAbandonedShare: endAbandonedExportShare,
    folderClears: () => folderClears,
    removeFile: removeExportFile,
    now: () => new Date(),
  })
