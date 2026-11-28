import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { I18nextProvider } from 'react-i18next'
import { i18n } from '../i18n'

// Expo Router requires a default export for route files; everything else in the app uses named exports.
const RootLayout = () => (
  <I18nextProvider i18n={i18n}>
    <StatusBar style="auto" />
    <Stack screenOptions={{ headerShown: false }} />
  </I18nextProvider>
)

export default RootLayout
