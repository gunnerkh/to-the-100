import { Stack, usePathname, useRouter, type Href } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { expoSecureKeyStore } from '@tothe100/platform-storage'
import {
  AccountGateScreens,
  AppLockProvider,
  CheckInProvider,
  FocusDaysProvider,
  HealthNumbersToastHost,
  MealLogProvider,
  OnboardingProvider,
  PendingDeleteReminder,
  QuitPlanProvider,
  NotSavedToastHost,
  QuitPlanToastHost,
  ReminderSync,
  ReminderTapRouter,
  ReviewDaysProvider,
  SavedReadingsProvider,
  SyncProvider,
  WeeklyReviewProvider,
} from '../components'
import { createAppLockServices } from '../appLockServices'
import { appCrashReports } from '../crashReportServices'
import { withAppDevClock } from '../debugSeedServices'
import { isPendingReminderDue } from '../deletionReceipts'
import { clearExportFolder } from '../exportServices'
import { ScreenHoldsContext, useAccountGateState, useExtrasEveryDay, useLanguageRefresh, useScreenHoldsFor, useThemeColors, useWipeState } from '../hooks'
import { appLanguage, i18n } from '../i18n'
import { appUnits } from '../units'
import { appExtrasEveryDay } from '../extras'
import { createNeedHelpServices, preloadNeedHelpCountry } from '../needHelpServices'
import { appNotifier, appReminderTaps, openReminderRoute, type ReminderKind } from '../notificationServices'
import {
  appAccountGate,
  appLifecycle,
  cancelScheduledNotifications,
  canSignIn,
  createAppOnboardingServices,
  onAppRestartRequested,
  onAppServicesReset,
  openAppCheckInStore,
  openAppDatabase,
  openAppFocusDaysStore,
  openAppMealLogStore,
  openAppOnboardingStore,
  openAppQuitPlanStore,
  openAppReviewDaysStore,
  openAppSavedReadingsStore,
  openAppSync,
  openAppWeeklyReviewStore,
  resetAppServices,
  restartAfterWipe,
  startOverWithoutKey,
} from '../onboardingServices'
import { appPendingDeleteReminder } from '../pendingDeleteReminder'
import { clearPhotoFiles } from '../photoFiles'
import { createAppRetryWipe } from '../privacyDeletionServices'
import { alwaysOpenRoutes, mismatchRoutes, personalRoutes } from '../routeGate'
import { appScreenLinks } from '../screenLinks'
import { appStartNeedHelp } from '../startNeedHelp'
import { appWipeState } from '../wipeState'

// The still-pending delete reminder (architecture 5.4.2 section 6): once per check-in day, and the foreground check.
const isDeleteReminderDue = () => isPendingReminderDue(expoSecureKeyStore, new Date())
const checkPendingDeletion = async () => (await openAppSync()).checkPendingAccountDeletion()
const retryWipe = createAppRetryWipe(openAppSync, openAppDatabase)

// Only after an earlier yes (RF-196). Before the database opens, so a failed open can be reported.
void appCrashReports().start()

// Expo Router requires a default export for route files; everything else in the app uses named exports.
const RootLayout = () => {
  const themeColors = useThemeColors()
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
  const gate = useMemo(appAccountGate, [])
  const accountState = useAccountGateState(gate)
  const screenHolds = useScreenHoldsFor(gate, pathname)
  // After a sign-out wipe the providers hold stores of the deleted database: a new key remounts them all, and they
  // open a fresh database (architecture 5.3.3).
  const [servicesGeneration, setServicesGeneration] = useState(0)
  // F15 plan 4, E14: an export file left behind when the app was killed during sharing goes on the next start.
  // RF-158: the same for meal photo files. Not once per run: Android can close the screen under the open camera and keep
  // the app running, and then the photo's own clean-up never comes.
  useEffect(() => {
    void clearExportFolder()
    clearPhotoFiles()
  }, [])
  useLanguageRefresh(appLanguage)
  useLanguageRefresh(appUnits)
  useLanguageRefresh(appExtrasEveryDay)
  const extrasTurnedOn = useExtrasEveryDay(appExtrasEveryDay)
  // The quit plan comes from its own provider.
  const checkInSettings = useMemo(() => ({ quitDate: null, extrasTurnedOn }), [extrasTurnedOn])
  useEffect(() => onAppServicesReset(() => setServicesGeneration((generation) => generation + 1)), [])
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  // A wipe that failed once, also at the app start, that no screen started, or whose screen has gone (RF-145).
  const wipe = useWipeState()
  useEffect(() => {
    if (wipe.needsRestart) void restartAfterWipe()
  }, [wipe.needsRestart])
  // A wipe that failed early never cancelled them, and none may reach the person meanwhile. They are planned again when
  // the app starts.
  useEffect(() => {
    if (wipe.failedMode) void cancelScheduledNotifications().catch(() => undefined)
  }, [wipe.failedMode])
  // Every wipe ends here: sign-out, a deleted account, the mismatch delete.
  const [isRestartWaiting, setIsRestartWaiting] = useState(false)
  useEffect(() => onAppRestartRequested(() => setIsRestartWaiting(true)), [])
  const restart = useCallback((hasScreens: boolean) => {
    setIsRestartWaiting(false)
    // The mismatch screen leaves by itself once the new, empty database is read.
    if (hasScreens && gate.state() !== 'otherAccount') router.replace('/')
    resetAppServices()
  }, [gate, router])
  const closeOpenScreens = useCallback(() => {
    const hasOpenScreens = router.canDismiss()
    if (hasOpenScreens) router.dismissAll()
    return hasOpenScreens
  }, [router])
  const followClosing = useCallback(
    (isClosing: boolean) => {
      if (isClosing) {
        appScreenLinks.startClosing()
        return
      }
      const path = appScreenLinks.finishClosing()
      // The new stack is not ready in the same turn.
      if (path) setTimeout(() => router.push(path as Href), 0)
    },
    [router],
  )
  const openDeleteReminder = useCallback(() => router.push('/delete-account?from=reminder'), [router])
  // A tap while that screen is already on top does not stack a second one (RF-54).
  const openReminder = useCallback((kind: ReminderKind) => openReminderRoute(router, pathnameRef.current, kind), [router])

  return (
    <I18nextProvider i18n={i18n}>
      {/* F15 app lock: above everything, so the lock covers every screen and modal. A wipe's reset makes it read the
          setting again (gone after the wipe), so a wiped phone never asks to unlock an empty app. */}
      <AppLockProvider services={appLockServices} needHelpServices={needHelpServices} generation={servicesGeneration}>
        <ScreenHoldsContext.Provider value={screenHolds}>
          <AccountGateScreens gate={gate} needHelpServices={needHelpServices} startNeedHelp={appStartNeedHelp} closeOpenScreens={closeOpenScreens} isRestartWaiting={isRestartWaiting} onRestart={restart} wipe={wipe} onRetryWipe={() => void retryWipe()} onStartOver={() => void startOverWithoutKey()} hasAccounts={canSignIn()} onClosingChange={followClosing}>
            {({ isOtherAccount, mismatchCount }) => (
              // Another account: a new key too, so nothing of the owner's stays in memory for a tap to change (RF-126).
              <SyncProvider
                key={`${servicesGeneration}-${mismatchCount}`}
                openSync={openAppSync}
                onForeground={appLifecycle.onForeground}
                onBackground={appLifecycle.onBackground}
              >
                <PendingDeleteReminder
                  reminder={appPendingDeleteReminder}
                  isAccountOpen={accountState === 'open'}
                  isDue={isDeleteReminderDue}
                  checkOnForeground={checkPendingDeletion}
                  onOpen={openDeleteReminder}
                />
                <OnboardingProvider openStore={openAppOnboardingStore} services={services}>
                  {/* Outside the weekly review: its weeks end on these days (RF-201). */}
                  <ReviewDaysProvider openStore={openAppReviewDaysStore}>
                  <WeeklyReviewProvider openStore={openAppWeeklyReviewStore}>
                    {/* Outside the check-in: the score reads the quit plan, ended on its anniversary first (6.3). */}
                    <QuitPlanProvider openStore={openAppQuitPlanStore}>
                      {/* Outside the check-in too: the score reads the saved readings. */}
                      <SavedReadingsProvider openStore={openAppSavedReadingsStore}>
                      <CheckInProvider openStore={openAppCheckInStore} settings={checkInSettings}>
                        <FocusDaysProvider openStore={openAppFocusDaysStore}>
                        <MealLogProvider openStore={openAppMealLogStore}>
                          <StatusBar style="auto" />
                          {/* Local check-in and weekly review reminders (F16): rescheduled whenever what decides them changes. */}
                          <ReminderSync notifier={notifier} isStopped={appWipeState.isActive} />
                          {/* A tap on a reminder opens the check-in or the weekly review (NT1, NT2). */}
                          <ReminderTapRouter taps={appReminderTaps} accountState={accountState} isBlocked={appScreenLinks.isBlocked} onOpen={openReminder} />
                          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: themeColors.background } }}>
                            <Stack.Protected guard={!isOtherAccount} redirectTo="/account-mismatch">
                              {personalRoutes.map((route) => <Stack.Screen key={route.name} {...route} />)}
                            </Stack.Protected>
                            <Stack.Protected guard={isOtherAccount} redirectTo="/">
                              {mismatchRoutes.map((route) => <Stack.Screen key={route.name} {...route} />)}
                            </Stack.Protected>
                            {alwaysOpenRoutes.map((route) => <Stack.Screen key={route.name} {...route} />)}
                          </Stack>
                          <QuitPlanToastHost />
                          <HealthNumbersToastHost />
                          <NotSavedToastHost />
                        </MealLogProvider>
                        </FocusDaysProvider>
                      </CheckInProvider>
                      </SavedReadingsProvider>
                    </QuitPlanProvider>
                  </WeeklyReviewProvider>
                  </ReviewDaysProvider>
                </OnboardingProvider>
              </SyncProvider>
            )}
          </AccountGateScreens>
        </ScreenHoldsContext.Provider>
      </AppLockProvider>
    </I18nextProvider>
  )
}

export default RootLayout
