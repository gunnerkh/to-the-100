import { healthConnectInstallUrl } from '@tothe100/platform-health'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import type { FailedHealthAnswer } from '../../aiConsent'
import { consentCheckboxKeys, spacing } from '../../consts'
import { connectHealthLabelKeys } from '../../healthAccess'
import { useAgreementMessages, useAnnounceOnShow, useHealthConnection, useOnboarding, useOnboardingNavigation, useShowAgreementMessage } from '../../hooks'
import type { HealthConsentState } from '../../onboardingAnswers'
import { lateConsentParam, stepAfterLateConsent, stepPaths } from '../../onboardingFlow'
import {
  appStoreUrl,
  AppText,
  ConsentCheckbox,
  consentSquareTop,
  doesFooterScroll,
  HealthConsentDetails,
  HealthConsentPoints,
  OnboardingScreen,
  PrimaryButton,
  SecondaryButton,
  StatusMessage,
  StatusMessageRoom,
  UpdateAppButton,
} from '../OnboardingParts'

// Asked again while a stored "yes" waits (RF-156): the same line as on the health agreement screen.
// A new major version adds its own "What's new:" sentence directly under `textChanged` (family.md 12.3), and also there
// (HealthConsentView.tsx).
const reasonLines = {
  countryChanged: { testID: 'onboarding.consent.countryChanged', key: 'healthConsent.countryChanged' },
  textChanged: { testID: 'onboarding.consent.changed', key: 'healthConsent.changed' },
} as const

const messageKeys = { tickBox: 'onboarding.consent.tickBoxError', yes: 'onboarding.consent.saveError', no: 'common.saveError' } as const

// Screen 3 (compliance 3.3): the health-data consent comes first and is separate from terms. Only
// "Connect" with the box ticked gives consent; "Continue without agreeing" (RF-102) always stores a decline, ticked
// box or not (Kataoka, 29 Nov). Health is opened only after the consent row is stored.
export const ConsentStep = () => {
  const { t, i18n } = useTranslation()
  const { healthConsent, consentMarket: market, needsAppUpdate, pauseReason, services, recordHealthConsent, goToStep } = useOnboarding()
  const { goNextWith, goTo } = useOnboardingNavigation('consent')
  const router = useRouter()
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>()
  // Opened again from screen 8 without consent (T8): a "yes" goes on to screens 5-7, a "no" back to screen 8.
  const isLateConsent = returnTo === lateConsentParam.returnTo
  const goOn = (decision: HealthConsentState | null) => {
    if (!isLateConsent) {
      goNextWith(decision)
      return
    }
    const target = stepAfterLateConsent(decision)
    if (target !== 'firstScore') {
      goTo(target)
      return
    }
    goToStep(target)
    if (router.canGoBack()) router.back()
    else router.replace(stepPaths[target])
  }
  const { phase: connectPhase, connect, stopWaiting } = useHealthConnection()
  // One text for both refusals in setup: there is no "Open Health Connect" here (permissions 7.1).
  const phase = connectPhase === 'deniedAgain' ? 'denied' : connectPhase
  // Goes up on each Connect, on a "no" and on leaving the screen: a "yes" still being stored then asks the phone nothing.
  const latestTap = useRef(0)
  // How many "no" answers are being saved: two quick taps can both be waiting.
  const savingNo = useRef(0)
  const stopConnecting = useCallback(() => {
    latestTap.current += 1
    stopWaiting()
  }, [stopWaiting])
  useFocusEffect(useCallback(() => stopConnecting, [stopConnecting]))
  useFocusEffect(useCallback(() => services.onHealthTextShown?.(), [services]))
  // Never pre-ticked; it shows ticked only if the user gave consent before, came back, and that "yes" still counts.
  const [isTicked, setIsTicked] = useState(healthConsent === 'granted')
  const { fontScale } = useWindowDimensions()
  const agreementMessage = useShowAgreementMessage({ squareTopIn: (box) => consentSquareTop(box, fontScale), doesButtonScroll: doesFooterScroll(fontScale) })
  const [showNoConsent, setShowNoConsent] = useState(false)
  const [failedAnswer, setFailedAnswer] = useState<FailedHealthAnswer>(null)
  const messages = useAgreementMessages(failedAnswer)
  // From the first tap on a button only the message under the box speaks, until the person comes back to this screen (RF-180).
  const [hasTappedButton, setHasTappedButton] = useState(false)
  const { dropSpace } = messages
  const hidesSaveError = hasTappedButton || messages.isTickBoxShown || failedAnswer !== null
  useFocusEffect(
    useCallback(() => {
      dropSpace()
      setHasTappedButton(false)
    }, [dropSpace]),
  )

  // A "yes" that stops counting while the screen is open, or a text for another market, empties the box (RF-127).
  useEffect(() => {
    if (healthConsent !== 'granted') setIsTicked(false)
  }, [healthConsent, market])

  // This app is too old for the text (family.md 12.3): "Update the app" in place of everything on the screen.
  const showsUpdateApp = needsAppUpdate && !showNoConsent && (phase === 'idle' || phase === 'connecting')
  const needsAppUpdateRef = useRef(needsAppUpdate)
  needsAppUpdateRef.current = needsAppUpdate
  const updateTitleRef = useRef<ViewInstance | null>(null)
  useAnnounceOnShow(updateTitleRef, showsUpdateApp ? t('healthConsent.updateApp.title') : null, showsUpdateApp)

  // Stores the decision (nothing new for the same answer to the same text) and answers where the consent stands then.
  // 'failed' when the write failed.
  const storeDecision = async (granted: boolean): Promise<HealthConsentState | null | 'failed'> => {
    messages.onAnswer()
    setFailedAnswer(null)
    try {
      return await recordHealthConsent(granted, i18n.language)
    } catch {
      // Not logged: the error can carry stored details. The user stays here and can try again.
      // "Tick the box" may have come up while this was being saved: the failed answer matters more.
      messages.onAnswer()
      setFailedAnswer(granted ? 'yes' : 'no')
      agreementMessage.show('saveError')
      return 'failed'
    }
  }

  const onConnect = async () => {
    if (phase === 'connecting' || agreementMessage.isConnectPaused()) return
    setHasTappedButton(true)
    // The button is never disabled; tapping it unticked explains why (wireframes recommendation 9).
    if (!isTicked) {
      messages.showTickBox()
      setFailedAnswer(null)
      agreementMessage.show('tickBox')
      return
    }
    // A "no" is being saved: it stands, and this tap must not store a "yes" after it.
    if (savingNo.current > 0) return
    const tap = (latestTap.current += 1)
    const consent = await storeDecision(true)
    if (consent === 'failed' || tap !== latestTap.current) return
    // The server no longer accepts this text: nothing was stored, and "Update the app" is on the screen now.
    if (consent !== 'granted') return
    // The same can happen while the Health permission is open.
    if ((await connect()) === 'continue' && !needsAppUpdateRef.current) goOn('granted')
  }

  const onNotNow = async () => {
    setHasTappedButton(true)
    stopConnecting()
    savingNo.current += 1
    // Never throws, so the count always goes back.
    const consent = await storeDecision(false)
    savingNo.current -= 1
    if (consent !== 'failed') setShowNoConsent(true)
  }

  const continueButton = (
    <PrimaryButton label={t('common.continue')} onPress={() => goOn(healthConsent)} testID="onboarding.consent.continue" />
  )

  if (phase === 'notInstalled') {
    return (
      <OnboardingScreen
        step="consent"
        testID="onboarding.consent"
        title={t('onboarding.consent.installHealthConnect')}
        footer={
          <>
            <PrimaryButton label={t('onboarding.consent.openPlayStore')} onPress={() => void services.openUrl(healthConnectInstallUrl)}
              testID="onboarding.consent.openPlayStore"
            />
            <SecondaryButton label={t('common.skip')} onPress={() => goOn(healthConsent)} testID="onboarding.consent.skipInstall" />
          </>
        }
      >
        <View testID="onboarding.consent.state.notInstalled">
          <AppText>{t('onboarding.consent.installBody')}</AppText>
        </View>
      </OnboardingScreen>
    )
  }

  if (phase === 'denied' || phase === 'unsupported' || showNoConsent) {
    const stateId = phase === 'denied' || phase === 'unsupported' ? phase : 'noConsent'
    const messageKey =
      phase === 'denied'
        ? 'onboarding.consent.permissionDenied'
        : phase === 'unsupported'
          ? 'onboarding.consent.unsupported'
          : 'onboarding.consent.noConsent'
    return (
      <OnboardingScreen step="consent"
        testID="onboarding.consent" title={t('onboarding.consent.title')} footer={continueButton}>
        <StatusMessage text={t(messageKey)} testID={`onboarding.consent.state.${stateId}`} />
      </OnboardingScreen>
    )
  }

  if (showsUpdateApp) {
    const hasStore = appStoreUrl() !== null
    // "Continue" stores neither a "yes" nor a "no": nobody can answer a text they can't see. Onboarding goes on as without
    // consent, by the consent status.
    return (
      <OnboardingScreen
        step="consent"
        testID="onboarding.consent"
        footer={
          hasStore ? (
            <>
              <UpdateAppButton testID="onboarding.consent.state.updateApp.open" />
              <SecondaryButton label={t('common.continue')} onPress={() => goOn(healthConsent)} testID="onboarding.consent.continue" />
            </>
          ) : (
            continueButton
          )
        }
      >
        <View accessibilityLiveRegion="polite" style={styles.consent} testID="onboarding.consent.state.updateApp">
          <View ref={updateTitleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="onboarding.consent.state.updateApp.title">
              {t('healthConsent.updateApp.title')}
            </AppText>
          </View>
          <AppText testID="onboarding.consent.state.updateApp.body">{t('healthConsent.updateApp.body')}</AppText>
        </View>
      </OnboardingScreen>
    )
  }

  return (
    <OnboardingScreen
      step="consent"
        testID="onboarding.consent"
      title={t('onboarding.consent.title')}
      {...agreementMessage.frame}
      hidesSaveError={hidesSaveError}
      saveErrorReading={failedAnswer ? 'never' : hidesSaveError ? 'wait' : 'now'}
      footer={
        <>
          <View ref={agreementMessage.buttonRef} collapsable={false}>
            <PrimaryButton
              label={t(connectHealthLabelKeys[services.healthAdapter.platform])}
              onPress={() => void onConnect()}
              testID="onboarding.consent.connectHealth"
            />
          </View>
          <SecondaryButton label={t('onboarding.consent.notNow')} onPress={() => void onNotNow()} testID="onboarding.consent.notNow" />
        </>
      }
    >
      {pauseReason ? (
        <View accessibilityLiveRegion="polite">
          <AppText testID={reasonLines[pauseReason].testID}>{t(reasonLines[pauseReason].key)}</AppText>
        </View>
      ) : null}
      <HealthConsentPoints />
      <View style={styles.consent}>
        <View ref={agreementMessage.boxRef} collapsable={false}>
          <ConsentCheckbox
            label={t(consentCheckboxKeys[market])}
            isChecked={isTicked}
            testID="onboarding.consent.healthDataCheckbox"
            onToggle={() => {
              setIsTicked((ticked) => !ticked)
              messages.onBoxTap()
            }}
          />
        </View>
        {/* Different keys: `place` waits for the first layout of a new view. */}
        {messages.isTickBoxShown ? (
          <View key="tickBox" {...agreementMessage.place('tickBox')} collapsable={false} testID="onboarding.consent.tickBoxError.place">
            <StatusMessage text={t(messageKeys.tickBox)} notice={messages.tickBoxNotice} testID="onboarding.consent.tickBoxError" />
          </View>
        ) : null}
        {messages.room ? <StatusMessageRoom key="room" text={t(messageKeys[messages.room])} /> : null}
        {messages.shownFailure ? (
          <View key="saveError" {...agreementMessage.place('saveError')} collapsable={false} testID="onboarding.consent.saveError.place">
            <StatusMessage text={t(messageKeys[messages.shownFailure])} testID="onboarding.consent.saveError" />
          </View>
        ) : null}
        <HealthConsentDetails testID="onboarding.consent.readMore" />
      </View>
      {phase === 'connecting' ? <StatusMessage text={t('common.loading')} /> : null}
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  consent: {
    gap: spacing.item,
  },
})
