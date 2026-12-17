import { expoSecureKeyStore, readSecureItemNow } from '@tothe100/platform-storage'
import { requireOptionalNativeModule } from 'expo'
import { getLocales } from 'expo-localization'
import { Linking, Platform, Share } from 'react-native'
import type { NeedHelpServices } from './components/NeedHelpScreen/types'
import { createSavedCountryMemory, withSavedCountryReadTiming } from './needHelp'

// The part of expo-clipboard's native module that "Copy number" uses (`expo-clipboard` passes its options flattened; we
// pass none).
type ClipboardModule = { setStringAsync: (text: string, options: Record<string, never>) => Promise<boolean> }

// Loaded on the first copy, never at import: `expo-clipboard` requires its native module when imported, and this file
// is imported by the root layout, so a build without the module (an older dev client or binary, or an update sent to
// one) would crash at launch and take the lock overlay and Need help down with it (Hirao on #389). Missing module:
// the copy rejects and the screen keeps the number as selectable text.
const copyToClipboard = async (text: string): Promise<void> => {
  const clipboard = requireOptionalNativeModule<ClipboardModule>('ExpoClipboard')
  if (!clipboard) throw new Error('The clipboard module is not in this build')
  await clipboard.setStringAsync(text, {})
}

// Development builds log the start-up read's duration (never the value); release builds call readSecureItemNow as is.
const readSavedCountryNow = withSavedCountryReadTiming(readSecureItemNow, {
  isDev: __DEV__,
  log: (line) => console.info(line),
  clock: () => performance.now(),
})

// One copy for the app run, shared by the Need help? route and the lock screen's entry.
const savedCountry = createSavedCountryMemory(expoSecureKeyStore, readSavedCountryNow)

/** Reads the saved Need help country into memory. Called once at app start; never throws. */
export const preloadNeedHelpCountry = (): void => {
  savedCountry.now()
}

/** The wipe removed the key; the copy in memory goes too, so the next open uses the phone's region. */
export const forgetNeedHelpCountry = (): void => savedCountry.forget()

// Need help? reads only the phone's region and the saved country (secure storage, not the database), so it works
// before onboarding has loaded, offline, without signing in and from the app lock screen (need-help.md 2).
// TODO(Sulaman): fall back to the SIM country when the region is not set (need-help.md 3.1); Expo has no API yet.
export const createNeedHelpServices = (): NeedHelpServices => ({
  region: getLocales()[0]?.regionCode ?? null,
  platform: Platform.OS === 'ios' ? 'ios' : 'android',
  now: () => new Date(),
  openUrl: (url) => Linking.openURL(url),
  // Android 11+ answers false without a <queries> entry for tel:, which would hide every Call button, so Android
  // keeps the buttons until that is configured. TODO(Sulaman): add the queries entry and check on a tablet.
  canMakeCalls: async () => (Platform.OS === 'ios' ? Linking.canOpenURL('tel:112') : true),
  // The "Change country" choice, in the same secure store as the app lock setting (need-help.md 11.1, T14), kept in
  // memory for the app run so the screen and the lock screen's entry have it on the first frame.
  savedCountryNow: savedCountry.now,
  readSavedCountry: savedCountry.read,
  saveCountry: savedCountry.save,
  share: async (message) => {
    await Share.share({ message })
  },
  // "Copy number" on a phone that can't call (RF-55). The screen shows "Number copied" after a successful copy.
  copyText: copyToClipboard,
})
