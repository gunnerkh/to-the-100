import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useMemo } from 'react'
import { I18nextProvider } from 'react-i18next'
import { CheckInProvider, MealLogProvider, OnboardingProvider, SyncProvider, WeeklyReviewProvider } from '../components'
import { withAppDevClock } from '../debugSeedServices'
import { i18n } from '../i18n'
import {
  appLifecycle,
  createAppOnboardingServices,
  openAppCheckInStore,
  openAppMealLogStore,
  openAppOnboardingStore,
  openAppSync,
  openAppWeeklyReviewStore,
} from '../onboardingServices'

// Expo Router requires a default export for route files; everything else in the app uses named exports.
const RootLayout = () => {
  // The dev clock (debugSeedServices.ts) only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1.
  const services = useMemo(() => withAppDevClock(createAppOnboardingServices()), [])

  return (
    <I18nextProvider i18n={i18n}>
      <SyncProvider openSync={openAppSync} onForeground={appLifecycle.onForeground} onBackground={appLifecycle.onBackground}>
        <OnboardingProvider openStore={openAppOnboardingStore} services={services}>
          <WeeklyReviewProvider openStore={openAppWeeklyReviewStore}>
            <CheckInProvider openStore={openAppCheckInStore}>
              <MealLogProvider openStore={openAppMealLogStore}>
                <StatusBar style="auto" />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="check-in" options={{ presentation: 'fullScreenModal' }} />
                  {/* Modals too, so they open above the check-in sheet. */}
                  <Stack.Screen name="snap" options={{ presentation: 'fullScreenModal' }} />
                  <Stack.Screen name="need-help" options={{ presentation: 'fullScreenModal' }} />
                  {/* The AI reading consent from Me (snap-confirm 15.4); Snap or say shows it inside its own modal. */}
                  <Stack.Screen name="ai-consent" options={{ presentation: 'fullScreenModal' }} />
                  {/* The health-data consent from Me when it is off (consent ruling 3). */}
                  <Stack.Screen name="health-consent" options={{ presentation: 'fullScreenModal' }} />
                  {/* Pushed screens without the tab bar (weekly review section 3). Back is handled inside, step by
                      step, so the edge swipe is off rather than leaving the whole review. */}
                  <Stack.Screen name="weekly-review" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="focus-picker" options={{ gestureEnabled: false }} />
                </Stack>
              </MealLogProvider>
            </CheckInProvider>
          </WeeklyReviewProvider>
        </OnboardingProvider>
      </SyncProvider>
    </I18nextProvider>
  )
}

export default RootLayout
