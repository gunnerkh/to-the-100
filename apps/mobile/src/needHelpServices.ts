import { expoSecureKeyStore } from '@tothe100/platform-storage'
import { getLocales } from 'expo-localization'
import { Linking, Platform, Share } from 'react-native'
import type { NeedHelpServices } from './components/NeedHelpScreen/types'
import { readNeedHelpCountry, writeNeedHelpCountry } from './needHelp'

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
  // The "Change country" choice, in the same secure store as the app lock setting (need-help.md 11.1, T14).
  readSavedCountry: () => readNeedHelpCountry(expoSecureKeyStore),
  saveCountry: (country) => writeNeedHelpCountry(expoSecureKeyStore, country),
  share: async (message) => {
    await Share.share({ message })
  },
})
