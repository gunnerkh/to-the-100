import { requireOptionalNativeModule } from 'expo'
import { shareAsync } from 'expo-sharing'
import { Platform } from 'react-native'
import { i18n } from './i18n'

// The app's own iPhone module, `modules/export-share-sheet` (RF-138).
type ShareSheetModule = {
  share: (uri: string, title: string) => Promise<void>
  dismiss: () => Promise<void>
  endAbandoned: () => Promise<boolean>
}

// Asked for on use, never at import: the root layout imports this file, and an older build doesn't have the module.
const shareSheetModule = (): ShareSheetModule | null => requireOptionalNativeModule<ShareSheetModule>('ExportShareSheet')

/**
 * Opens the phone's share sheet with the export; resolves when it closes. On iPhone only over the app's own module: without
 * it the export fails, because expo-sharing's sheet shows a picture of the file's text and can't be closed.
 */
export const shareExportFile = async (uri: string): Promise<void> => {
  if (Platform.OS !== 'ios') {
    await shareAsync(uri, { mimeType: 'application/json', UTI: 'public.json' })
    return
  }
  const module = shareSheetModule()
  if (!module) throw new Error('The share sheet module is not in this build')
  await module.share(uri, i18n.t('app.name'))
}

/**
 * Closes the sheet and anything opened from it (iPhone; Android is RF-166). Never throws and gives nothing to wait for,
 * so a wipe can't stop on it. Call it after the file is deleted.
 */
export const closeExportShareSheet = (): void => {
  if (Platform.OS !== 'ios') return
  try {
    shareSheetModule()
      ?.dismiss()
      .catch(() => undefined)
  } catch {
    // The file is gone already; the sheet has nothing to give.
  }
}

/**
 * Ends a share that still waits although its sheet is gone (a Need help link can take it away); the share then resolves.
 * False when nothing was ended: the sheet, a screen from it or a chosen app may still need the file. Always false on Android.
 */
export const endAbandonedExportShare = async (): Promise<boolean> => {
  if (Platform.OS !== 'ios') return false
  return (await shareSheetModule()?.endAbandoned()) ?? false
}
