import { getLocales } from 'expo-localization'
import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { Linking, Platform, Share } from 'react-native'
import { NeedHelpScreen, type NeedHelpServices } from '../components'

// A modal above the check-in sheet or the tabs. Reads only the phone's region, so it works before onboarding
// has loaded, offline, and without signing in.
// TODO(Sulaman): fall back to the SIM country when the region is not set (need-help.md 3.1); Expo has no API yet.
const createServices = (): NeedHelpServices => ({
  region: getLocales()[0]?.regionCode ?? null,
  platform: Platform.OS === 'ios' ? 'ios' : 'android',
  now: () => new Date(),
  openUrl: (url) => Linking.openURL(url),
  // Android 11+ answers false without a <queries> entry for tel:, which would hide every Call button, so Android
  // keeps the buttons until that is configured. TODO(Sulaman): add the queries entry and check on a tablet.
  canMakeCalls: async () => (Platform.OS === 'ios' ? Linking.canOpenURL('tel:112') : true),
  share: async (message) => {
    await Share.share({ message })
  },
})

const NeedHelpRoute = () => {
  const router = useRouter()
  const services = useMemo(() => createServices(), [])
  return <NeedHelpScreen services={services} onClose={() => router.back()} showUnverified={__DEV__} />
}

export default NeedHelpRoute
