import { Link, useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { appAiConsentGate } from '../../aiConsentServices'
import { takeConnectStepShown } from '../../connectStepReturn'
import { appCrashReports } from '../../crashReportServices'
import { createAppExportMyData } from '../../exportServices'
import { accountRowFor } from '../../accountRow'
import { keepHelpContactWhole } from '../../japaneseBreaks'
import { appLanguage } from '../../i18n'
import { appReminderPermission } from '../../notificationServices'
import { canCalculateScore } from '../../onboardingFlow'
import { appAccountGate, canSignIn, isSignedIn, openAppSync } from '../../onboardingServices'
import { DividedCard, LanguageRow, MenuRow, NotificationsRow, PlaceholderScreen, PrivacySection, Toast } from '../../components'
import { takeKeptToastRequest } from '../../pendingDeleteReminder'
import { isAppAiReadingAvailable } from '../../snapServices'
import { maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useExportMyData, useExportRowFocus, useOnboarding, useThemeColors } from '../../hooks'

const openExportSources = async () => (await openAppSync()).exportSources()
const createExport = (confirmIdentity: () => Promise<boolean>) => createAppExportMyData(openExportSources, confirmIdentity, appAccountGate())

// Me is still a placeholder. "Need help?" is already here, as the first row (need-help.md 2: row 2, under the
// name and plan, which don't exist yet), then Privacy and data with its consent, app lock, Export my data and delete
// rows. The health data check link exists only in development builds.
const MeScreen = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const themeColors = useThemeColors()
  // Read the AI reading row again whenever Me comes back into view (after the consent screen).
  const [reloadKey, setReloadKey] = useState(0)
  // And when it changes while Me is open (a sync brings a new required version, or another phone's answer).
  const { healthConsent } = useOnboarding()
  useEffect(() => setReloadKey((value) => value + 1), [healthConsent])
  // The delete screens' export link lands here with the Export row in view and focused (other-screens "Export my data").
  const { scrollRef, focusExportRequest, onScreenFocus, scrollTo } = useExportRowFocus()
  // "Keep my account" lands here with its toast (other-screens 3: announced, 4 seconds).
  const [showsKeptToast, setShowsKeptToast] = useState(false)
  const hideKeptToast = useCallback(() => setShowsKeptToast(false), [])
  // However the country screen was left (Back, a swipe, an answered agreement), its row gets focus.
  const isCountryOpen = useRef(false)
  const [focusCountryRequest, setFocusCountryRequest] = useState(0)
  // The same for the crash report question (RF-196).
  const isCrashReportsOpen = useRef(false)
  const [focusCrashReportsRequest, setFocusCrashReportsRequest] = useState(0)
  const openCrashReports = () => {
    isCrashReportsOpen.current = true
    router.push('/crash-reports')
  }
  // The same for Profile, Connected data, Extras, the language screen and Help and contact.
  const openedRow = useRef<RefObject<ViewInstance | null> | null>(null)
  const profileRowRef = useRef<ViewInstance | null>(null)
  const connectedDataRowRef = useRef<ViewInstance | null>(null)
  const languageRowRef = useRef<ViewInstance | null>(null)
  const extrasRowRef = useRef<ViewInstance | null>(null)
  const helpContactRowRef = useRef<ViewInstance | null>(null)
  const openProfile = () => {
    openedRow.current = profileRowRef
    router.push('/profile')
  }
  const openConnectedData = () => {
    openedRow.current = connectedDataRowRef
    router.push('/connected-data')
  }
  const openExtras = () => {
    openedRow.current = extrasRowRef
    router.push('/extras')
  }
  const openLanguage = () => {
    openedRow.current = languageRowRef
    router.push('/language')
  }
  const openHelpContact = () => {
    openedRow.current = helpContactRowRef
    router.push('/help-and-contact')
  }
  // The health row after the Connect step that followed a "yes" (permissions 7.1).
  const [focusHealthRequest, setFocusHealthRequest] = useState(0)
  const openCountry = () => {
    isCountryOpen.current = true
    router.push('/country')
  }
  useFocusEffect(
    useCallback(() => {
      setReloadKey((value) => value + 1)
      onScreenFocus()
      if (takeKeptToastRequest()) setShowsKeptToast(true)
      if (takeConnectStepShown() === 'agreement' && !isCountryOpen.current) setFocusHealthRequest((value) => value + 1)
      if (isCountryOpen.current) setFocusCountryRequest((value) => value + 1)
      isCountryOpen.current = false
      if (isCrashReportsOpen.current) setFocusCrashReportsRequest((value) => value + 1)
      isCrashReportsOpen.current = false
      const rowRef = openedRow.current
      openedRow.current = null
      if (!rowRef) return undefined
      // Connected data has no row once health information is off: the health row instead.
      if (!rowRef.current) {
        setFocusHealthRequest((value) => value + 1)
        return undefined
      }
      const frame = focusOn(rowRef)
      return () => cancelAnimationFrame(frame)
    }, [onScreenFocus]),
  )
  // Export my data (PD4), behind app lock's prompt with its own reason line.
  const exportMyData = useExportMyData(createExport)
  // "Sign out" while signed in, "Sign in" while signed out (architecture 5.3.3, RF-29; under Help and contact).
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  useFocusEffect(
    useCallback(() => {
      let isActive = true
      isSignedIn().then(
        (value) => {
          if (isActive) setSignedIn(value)
        },
        () => undefined,
      )
      return () => {
        isActive = false
      }
    }, []),
  )
  const accountRow = accountRowFor(signedIn, canSignIn())

  return (
    <View style={styles.screen}>
      <PlaceholderScreen titleKey="tabs.me" testID="tabs.me" scrollRef={scrollRef}>
        <View style={styles.firstCard}>
          <DividedCard>
            {/* An open hand, not a cross, heart monitor or siren (need-help.md 2). */}
            <MenuRow label={t('help.link')} icon="hand-left-outline" onPress={() => router.push('/need-help')} testID="tabs.me.needHelp" />
            {/* K3: "How your score works" opens the in-app screen; every area row there opens its area detail. */}
            <MenuRow label={t('scoreInfo.title')} icon="information-circle-outline" onPress={() => router.push('/how-score-works')} testID="tabs.me.howScoreWorks" />
          </DividedCard>
        </View>
        <View style={styles.firstCard}>
          <DividedCard>
            <MenuRow ref={profileRowRef} label={t('profile.title')} onPress={openProfile} testID="tabs.me.profile" />
            {canCalculateScore(healthConsent) ? <MenuRow ref={connectedDataRowRef} label={t('settings.connectedData')} onPress={openConnectedData} testID="me.connectedData" /> : null}
            <NotificationsRow access={appReminderPermission} onOpen={() => router.push('/notifications')} />
            <MenuRow ref={extrasRowRef} label={t('settings.extras.title')} onPress={openExtras} testID="tabs.me.extras" />
            <LanguageRow ref={languageRowRef} setting={appLanguage} onOpen={openLanguage} />
          </DividedCard>
        </View>
        <PrivacySection
          gate={appAiConsentGate()}
          onTurnOnAiReading={() => router.push('/ai-consent')}
          onTurnOnHealthData={() => router.push('/health-consent')}
          onOpenCountry={openCountry}
          focusCountryRequest={focusCountryRequest}
          focusHealthRequest={focusHealthRequest}
          reloadKey={reloadKey}
          crashReports={appCrashReports()}
          onOpenCrashReports={openCrashReports}
          focusCrashReportsRequest={focusCrashReportsRequest}
          onDeleteHealth={() => router.push('/delete-health')}
          onDeleteAccount={() => router.push('/delete-account')}
          exportMyData={exportMyData}
          focusExportRequest={focusExportRequest}
          onScrollTo={scrollTo}
          isAiAvailable={isAppAiReadingAvailable()}
        />
        <View style={styles.accountCard}>
          <DividedCard>
            <MenuRow
              ref={helpContactRowRef}
              label={t('settings.help.title')}
              drawnLabel={keepHelpContactWhole(t('settings.help.title'))}
              onPress={openHelpContact}
              testID="tabs.me.helpAndContact"
            />
            {accountRow === 'signIn' ? <MenuRow label={t('account.signInRow')} onPress={() => router.push('/sign-in')} testID="tabs.me.signIn" /> : null}
            {accountRow === 'signOut' ? <MenuRow label={t('account.signOutRow')} onPress={() => router.push('/sign-out')} testID="tabs.me.signOut" /> : null}
          </DividedCard>
        </View>
        {__DEV__ ? (
          <Link href="/debug/health" accessibilityRole="link" style={styles.link}>
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.linkText, { color: themeColors.accent }]}>
              {t('debugHealth.openLink')}
            </Text>
          </Link>
        ) : null}
      </PlaceholderScreen>
      {showsKeptToast ? <Toast text={t('me.privacy.deleteAccount.keptToast')} onHide={hideKeptToast} testID="me.deleteAccount.keptToast" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  firstCard: {
    marginTop: spacing.cardGap,
  },
  accountCard: {
    marginTop: spacing.cardGap,
  },
  link: {
    minHeight: minTapTarget,
    marginTop: spacing.section,
    paddingVertical: spacing.item,
  },
  linkText: {
    fontSize: typography.body,
    textDecorationLine: 'underline',
  },
})

export default MeScreen
