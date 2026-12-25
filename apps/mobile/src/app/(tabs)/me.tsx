import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { appAiConsentGate } from '../../aiConsentServices'
import { connectStepHref, noConnectStepReturn, takeConnectStepShown } from '../../connectStepReturn'
import { appCrashReports } from '../../crashReportServices'
import { createAppExportMyData } from '../../exportServices'
import { accountRowFor } from '../../accountRow'
import { appAccountGate, canSignIn, isSignedIn, openAppSync } from '../../onboardingServices'
import { PlaceholderScreen, PrivacySection, Toast } from '../../components'
import { takeKeptToastRequest } from '../../pendingDeleteReminder'
import { isAppAiReadingAvailable } from '../../snapServices'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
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
  const { healthConsent, healthLink } = useOnboarding()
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
  // After the Connect step (permissions 7.1): its row, or the health row when that is gone.
  const [connectStepReturn, setConnectStepReturn] = useState(noConnectStepReturn)
  const openCountry = () => {
    isCountryOpen.current = true
    router.push('/country')
  }
  useFocusEffect(
    useCallback(() => {
      setReloadKey((value) => value + 1)
      onScreenFocus()
      if (takeKeptToastRequest()) setShowsKeptToast(true)
      const openedFrom = takeConnectStepShown()
      if (openedFrom && !isCountryOpen.current) setConnectStepReturn(({ count }) => ({ count: count + 1, openedFrom }))
      if (isCountryOpen.current) setFocusCountryRequest((value) => value + 1)
      isCountryOpen.current = false
      if (isCrashReportsOpen.current) setFocusCrashReportsRequest((value) => value + 1)
      isCrashReportsOpen.current = false
    }, [onScreenFocus]),
  )
  // Export my data (PD4), behind app lock's prompt with its own reason line.
  const exportMyData = useExportMyData(createExport)
  // "Sign out" while signed in, "Sign in" while signed out (architecture 5.3.3, RF-29; Me section 10, under Help and
  // contact once that exists).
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

  return (
    <View style={styles.screen}>
      <PlaceholderScreen titleKey="tabs.me" testID="tabs.me" scrollRef={scrollRef}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/need-help')}
          testID="tabs.me.needHelp"
          style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
        >
          {/* An open hand, not a cross, heart monitor or siren (need-help.md 2). */}
          <Ionicons name="hand-left-outline" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowText, { color: themeColors.text }]}>
            {t('help.link')}
          </Text>
        </Pressable>
        {/* K3: "How your score works" opens the in-app screen; every area row there opens its area detail. */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/how-score-works')}
          testID="tabs.me.howScoreWorks"
          style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="information-circle-outline" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowText, { color: themeColors.text }]}>
            {t('scoreInfo.title')}
          </Text>
        </Pressable>
        <PrivacySection
          gate={appAiConsentGate()}
          onTurnOnAiReading={() => router.push('/ai-consent')}
          onTurnOnHealthData={() => router.push('/health-consent')}
          onOpenCountry={openCountry}
          focusCountryRequest={focusCountryRequest}
          healthLink={healthLink}
          onConnectHealth={() => router.push(connectStepHref)}
          connectStepReturn={connectStepReturn}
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
        {accountRowFor(signedIn, canSignIn()) === 'signIn' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/sign-in')}
            testID="tabs.me.signIn"
            style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <Ionicons name="log-in-outline" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowText, { color: themeColors.text }]}>
              {t('account.signInRow')}
            </Text>
          </Pressable>
        ) : null}
        {accountRowFor(signedIn, canSignIn()) === 'signOut' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/sign-out')}
            testID="tabs.me.signOut"
            style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <Ionicons name="log-out-outline" size={24} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowText, { color: themeColors.text }]}>
              {t('account.signOutRow')}
            </Text>
          </Pressable>
        ) : null}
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
  row: {
    minHeight: minTapTarget,
    marginTop: spacing.section,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  rowText: {
    flex: 1,
    fontSize: typography.body,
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
