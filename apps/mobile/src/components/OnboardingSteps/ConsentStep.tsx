import Ionicons from '@expo/vector-icons/Ionicons'
import { healthConnectInstallUrl } from '@tothe100/platform-health'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { consentCheckboxKeys, consentMarketFor, spacing } from '../../consts'
import { useHealthConnection, useOnboarding, useOnboardingNavigation, useThemeColors } from '../../hooks'
import {
  AppText,
  ConsentCheckbox,
  Disclosure,
  OnboardingScreen,
  PrimaryButton,
  SecondaryButton,
  StatusMessage,
} from '../OnboardingParts'

type PointProps = { icon: 'heart-outline' | 'ban-outline' | 'trash-outline'; text: string }

const Point = ({ icon, text }: PointProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.point}>
      <Ionicons name={icon} size={26} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <View style={styles.pointText}>
        <AppText>{text}</AppText>
      </View>
    </View>
  )
}

// Screen 3 (compliance 3.3): the health-data consent comes first and is separate from terms. Health is
// connected only after the box is ticked; "Not now" goes on without reading anything from Health.
export const ConsentStep = () => {
  const { t } = useTranslation()
  const { answers, services, recordHealthConsent } = useOnboarding()
  const { goNext } = useOnboardingNavigation('consent')
  const { phase, connect } = useHealthConnection()
  // Never pre-ticked; it shows ticked only if the user ticked it before and came back.
  const [isTicked, setIsTicked] = useState(answers.healthConsent === 'granted')
  const [showTickError, setShowTickError] = useState(false)
  const [showNoConsent, setShowNoConsent] = useState(false)
  const market = consentMarketFor(services.region)
  const isIos = services.healthAdapter.platform === 'ios'

  const saveDecision = async (granted: boolean) => {
    const current = answers.healthConsent
    if ((granted && current !== 'granted') || (!granted && current !== 'declined')) await recordHealthConsent(granted)
  }

  const onConnect = async () => {
    if (phase === 'connecting') return
    // The button is never disabled; tapping it unticked explains why (wireframes recommendation 9).
    if (!isTicked) {
      setShowTickError(true)
      return
    }
    await saveDecision(true)
    if ((await connect()) === 'continue') goNext()
  }

  const onNotNow = async () => {
    await saveDecision(isTicked)
    if (isTicked) goNext()
    else setShowNoConsent(true)
  }

  const continueButton = (
    <PrimaryButton label={t('common.continue')} onPress={() => goNext()} testID="onboarding.consent.continue" />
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
            <SecondaryButton label={t('common.skip')} onPress={() => goNext()} testID="onboarding.consent.skipInstall" />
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

  return (
    <OnboardingScreen
      step="consent"
        testID="onboarding.consent"
      title={t('onboarding.consent.title')}
      footer={
        <>
          <PrimaryButton
            label={t(isIos ? 'onboarding.consent.connectAppleHealth' : 'onboarding.consent.connectHealthConnect')}
            onPress={() => void onConnect()}
            testID="onboarding.consent.connectHealth"
          />
          <SecondaryButton label={t('common.notNow')} onPress={() => void onNotNow()} testID="onboarding.consent.notNow" />
        </>
      }
    >
      <View style={styles.points}>
        <Point icon="heart-outline" text={t('onboarding.consent.pointUse')} />
        <Point icon="ban-outline" text={t('onboarding.consent.pointAds')} />
        <Point icon="trash-outline" text={t('onboarding.consent.pointDelete')} />
      </View>
      <View style={styles.consent}>
        <ConsentCheckbox
          label={t(consentCheckboxKeys[market])}
          isChecked={isTicked}
          testID="onboarding.consent.healthDataCheckbox"
          onToggle={() => {
            setIsTicked((ticked) => !ticked)
            setShowTickError(false)
          }}
        />
        {showTickError ? (
          <StatusMessage text={t('onboarding.consent.tickBoxError')} testID="onboarding.consent.tickBoxError" />
        ) : null}
        <Disclosure label={t('common.readMore')} testID="onboarding.consent.readMore">
          <AppText>{t('onboarding.consent.details.what')}</AppText>
          <AppText>{t('onboarding.consent.details.where')}</AppText>
          <AppText>{t('onboarding.consent.details.howLong')}</AppText>
          <AppText>{t('onboarding.consent.details.rights')}</AppText>
        </Disclosure>
      </View>
      {phase === 'connecting' ? <StatusMessage text={t('common.loading')} /> : null}
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  points: {
    gap: spacing.card,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.card,
  },
  pointText: {
    flex: 1,
  },
  consent: {
    gap: spacing.item,
  },
})
