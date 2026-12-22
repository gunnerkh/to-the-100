import { Stack, usePathname, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { expoSecureKeyStore } from '@tothe100/platform-storage'
import {
  AppLockProvider,
  CheckInProvider,
  FocusDaysProvider,
  HealthNumbersToastHost,
  MealLogProvider,
  OnboardingProvider,
  PendingDeleteReminder,
  QuitPlanProvider,
  QuitPlanToastHost,
  ReminderSync,
  ReminderTapRouter,
  SyncProvider,
  WeeklyReviewProvider,
} from '../components'
import { createAppLockServices } from '../appLockServices'
import { withAppDevClock } from '../debugSeedServices'
import { tabs } from '../consts'
import { isPendingReminderDue } from '../deletionReceipts'
import { clearExportFolder } from '../exportServices'
import { i18n } from '../i18n'
import { createNeedHelpServices, preloadNeedHelpCountry } from '../needHelpServices'
import { appNotifier, appReminderTaps, openReminderRoute, type ReminderKind } from '../notificationServices'
import {
  appLifecycle,
  createAppOnboardingServices,
  markDeletedNotice,
  onAppServicesReset,
  openAppCheckInStore,
  openAppFocusDaysStore,
  openAppMealLogStore,
  openAppOnboardingStore,
  openAppQuitPlanStore,
  openAppSync,
  openAppWeeklyReviewStore,
  resetAppServices,
} from '../onboardingServices'
import { appPendingDeleteReminder } from '../pendingDeleteReminder'

// The still-pending delete reminder (architecture 5.4.2 section 6): once per check-in day, and the foreground check.
const isDeleteReminderDue = () => isPendingReminderDue(expoSecureKeyStore, new Date())
const checkPendingDeletion = async () => (await openAppSync()).checkPendingAccountDeletion()

// Where the account-mismatch screen takes over again (RF-125). Other screens, Need help? included, are left alone and
// lead back to a tab.
const tabPaths: readonly string[] = tabs.map(({ name }) => (name === 'index' ? '/' : `/${name}`))

// Expo Router requires a default export for route files; everything else in the app uses named exports.
const RootLayout = () => {
  // The dev clock (debugSeedServices.ts) only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1.
  const services = useMemo(() => withAppDevClock(createAppOnboardingServices()), [])
  const appLockServices = useMemo(createAppLockServices, [])
  const notifier = useMemo(appNotifier, [])
  // The saved Need help country is read into memory once here, so the screen and the lock screen's entry have it on
  // their first frame (need-help.md 11.1).
  const needHelpServices = useMemo(() => {
    preloadNeedHelpCountry()
    return createNeedHelpServices()
  }, [])
  const router = useRouter()
  const pathname = usePathname()
  // After a sign-out wipe the providers hold stores of the deleted database: a new key remounts them all, and they
  // open a fresh database (architecture 5.3.3).
  const [servicesGeneration, setServicesGeneration] = useState(0)
  // F15 plan 4, E14: an export file left behind when the app was killed during sharing goes on the next start.
  useEffect(() => {
    void clearExportFolder()
  }, [])
  useEffect(() => onAppServicesReset(() => setServicesGeneration((generation) => generation + 1)), [])
  // Sync tells this on every pass it refuses; open the screen once, not again while it is open.
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  const hasSeenMismatch = useRef(false)
  const showAccountMismatch = useCallback(() => {
    hasSeenMismatch.current = true
    // `navigate`, not `push`: a second call does not stack a second screen while the mismatch screen is on top, even before
    // it shows. With another screen above it (the check-in), a second one is still stacked: RF-126.
    if (pathnameRef.current !== '/account-mismatch') router.navigate('/account-mismatch')
  }, [router])
  // RF-125: sync tells it once per pass, but a navigation right after can cover or replace the screen (onboarding's last
  // step, a link to Home), and the next pass may be a long way off. So once told, every arrival on a tab asks again.
  useEffect(() => {
    if (!hasSeenMismatch.current || !tabPaths.includes(pathname)) return undefined
    let isActive = true
    openAppSync()
      .then((sync) => sync.accountBinding())
      .then(
        (binding) => {
          if (!isActive) return
          if (binding === 'otherAccount') showAccountMismatch()
          else hasSeenMismatch.current = false
        },
        // Not readable now: asked again on the next arrival, and by the next sync pass.
        () => undefined,
      )
    return () => {
      isActive = false
    }
  }, [pathname, showAccountMismatch])
  // The foreground check found the account gone and wiped the phone: Welcome says once that it is deleted.
  const showDeletedElsewhere = useCallback(() => {
    void markDeletedNotice()
      .catch(() => undefined)
      .then(() => {
        router.replace('/')
        resetAppServices()
      })
  }, [router])
  const openDeleteReminder = useCallback(() => router.push('/delete-account?from=reminder'), [router])
  // A tap while that screen is already on top does not stack a second one (RF-54).
  const openReminder = useCallback((kind: ReminderKind) => openReminderRoute(router, pathnameRef.current, kind), [router])

  return (
    <I18nextProvider i18n={i18n}>
      {/* F15 app lock: above everything, so the lock covers every screen and modal. A wipe's reset makes it read the
          setting again (gone after the wipe), so a wiped phone never asks to unlock an empty app. */}
      <AppLockProvider services={appLockServices} needHelpServices={needHelpServices} generation={servicesGeneration}>
        <SyncProvider
          key={servicesGeneration}
          openSync={openAppSync}
          onForeground={appLifecycle.onForeground}
          onBackground={appLifecycle.onBackground}
          onAccountMismatch={showAccountMismatch}
        >
          <PendingDeleteReminder
            reminder={appPendingDeleteReminder}
            isDue={isDeleteReminderDue}
            checkOnForeground={checkPendingDeletion}
            onDeletedElsewhere={showDeletedElsewhere}
            onOpen={openDeleteReminder}
          />
          <OnboardingProvider openStore={openAppOnboardingStore} services={services}>
            <WeeklyReviewProvider openStore={openAppWeeklyReviewStore}>
              {/* Outside the check-in: the score reads the quit plan, ended on its anniversary first (6.3). */}
              <QuitPlanProvider openStore={openAppQuitPlanStore}>
                <CheckInProvider openStore={openAppCheckInStore}>
                  <FocusDaysProvider openStore={openAppFocusDaysStore}>
                  <MealLogProvider openStore={openAppMealLogStore}>
                    <StatusBar style="auto" />
                    {/* Local check-in and weekly review reminders (F16): rescheduled whenever what decides them changes. */}
                    <ReminderSync notifier={notifier} />
                    {/* A tap on a reminder opens the check-in or the weekly review (NT1, NT2). */}
                    <ReminderTapRouter taps={appReminderTaps} onOpen={openReminder} />
                    <Stack screenOptions={{ headerShown: false }}>
                      <Stack.Screen name="check-in" options={{ presentation: 'fullScreenModal' }} />
                      {/* Modals too, so they open above the check-in sheet. */}
                      <Stack.Screen name="snap" options={{ presentation: 'fullScreenModal' }} />
                      <Stack.Screen name="need-help" options={{ presentation: 'fullScreenModal' }} />
                      {/* The AI reading consent from Me (snap-confirm 15.4); Snap or say shows it inside its own modal. */}
                      <Stack.Screen name="ai-consent" options={{ presentation: 'fullScreenModal' }} />
                      {/* The health-data consent from Me when it is off (consent ruling 3). */}
                      <Stack.Screen name="health-consent" options={{ presentation: 'fullScreenModal' }} />
                      {/* Sign out from Me, and "This phone has data from another account" (architecture 5.3.3). */}
                      <Stack.Screen name="sign-out" options={{ presentation: 'fullScreenModal' }} />
                      <Stack.Screen name="sign-in" options={{ presentation: 'fullScreenModal' }} />
                      <Stack.Screen name="account-mismatch" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
                      {/* Pushed screens without the tab bar (weekly review section 3). Back is handled inside, step by
                          step, so the edge swipe is off rather than leaving the whole review. */}
                      <Stack.Screen name="weekly-review" options={{ gestureEnabled: false }} />
                      <Stack.Screen name="focus-picker" options={{ gestureEnabled: false }} />
                      <Stack.Screen name="focus" />
                      {/* Area detail, Why this matters and How your score works: pushed, Back and the edge swipe pop (pillar-detail 2.2). */}
                      <Stack.Screen name="area/[pillar]/index" />
                      <Stack.Screen name="area/[pillar]/why" />
                      <Stack.Screen name="how-score-works" />
                      {/* Why your score moved: pushed like How your score works (why-score-moved 2). */}
                      <Stack.Screen name="why-score-moved" />
                      {/* F15 delete flows: pushed with their own Back arrow. No edge swipe, so Back stays disabled while a
                          delete runs. */}
                      <Stack.Screen name="delete-health" options={{ gestureEnabled: false }} />
                      <Stack.Screen name="delete-account" options={{ gestureEnabled: false }} />
                      {/* The quit plan: pushed with Back and the edge swipe, no tab bar (quit-plan 2.3). */}
                      <Stack.Screen name="quit-plan/index" />
                      <Stack.Screen name="quit-plan/date" />
                      {/* Health numbers entry (health-numbers 3, 5.1 E8): pushed, no tab bar. Back asks before
                          discarding typed values, so the edge swipe is off. */}
                      <Stack.Screen name="health-numbers/add" options={{ gestureEnabled: false }} />
                    </Stack>
                    <QuitPlanToastHost />
                    <HealthNumbersToastHost />
                  </MealLogProvider>
                  </FocusDaysProvider>
                </CheckInProvider>
              </QuitPlanProvider>
            </WeeklyReviewProvider>
          </OnboardingProvider>
        </SyncProvider>
      </AppLockProvider>
    </I18nextProvider>
  )
}

export default RootLayout
