import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useMemo } from 'react'
import { I18nextProvider } from 'react-i18next'
import { CheckInProvider, MealLogProvider, OnboardingProvider, SyncProvider } from '../components'
import { i18n } from '../i18n'
import {
  appLifecycle,
  createAppOnboardingServices,
  openAppCheckInStore,
  openAppMealLogStore,
  openAppOnboardingStore,
  openAppSync,
} from '../onboardingServices'

// Expo Router requires a default export for route files; everything else in the app uses named exports.
const RootLayout = () => {
  const services = useMemo(() => createAppOnboardingServices(), [])

  return (
    <I18nextProvider i18n={i18n}>
      <SyncProvider openSync={openAppSync} onForeground={appLifecycle.onForeground} onBackground={appLifecycle.onBackground}>
        <OnboardingProvider openStore={openAppOnboardingStore} services={services}>
          <CheckInProvider openStore={openAppCheckInStore}>
            <MealLogProvider openStore={openAppMealLogStore}>
              <StatusBar style="auto" />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="check-in" options={{ presentation: 'fullScreenModal' }} />
                {/* Modals too, so they open above the check-in sheet. */}
                <Stack.Screen name="snap" options={{ presentation: 'fullScreenModal' }} />
                <Stack.Screen name="need-help" options={{ presentation: 'fullScreenModal' }} />
              </Stack>
            </MealLogProvider>
          </CheckInProvider>
        </OnboardingProvider>
      </SyncProvider>
    </I18nextProvider>
  )
}

export default RootLayout
