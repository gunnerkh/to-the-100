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

// Screen 3 (compliance 3.3): the health-data consent comes first and is separate from terms. Only
// "Connect" with the box ticked gives consent; "Not now" always stores a decline, ticked box or not
// (Kataoka, 29 Nov). Health is opened only after the consent row is stored.
export const ConsentStep = () => {
  const { t } = useTranslation()
  const { healthConsent, services, recordHealthConsent } = useOnboarding()
  const { goNext, goNextWith } = useOnboardingNavigation('consent')
  const { phase, connect } = useHealthConnection()
  // Never pre-ticked; it shows ticked only if the user gave consent before and came back.
  const [isTicked, setIsTicked] = useState(healthConsent === 'granted')
  const [showTickError, setShowTickError] = useState(false)
  const [showNoConsent, setShowNoConsent] = useState(false)
  const [showSaveError, setShowSaveError] = useState(false)
  const market = consentMarketFor(services.region)
  const isIos = services.healthAdapter.platform === 'ios'

  // Stores the decision unless it is already the latest one. False when the write failed.
  const storeDecision = async (granted: boolean): Promise<boolean> => {
    if (healthConsent === (granted ? 'granted' : 'declined')) return true
    try {
      await recordHealthConsent(granted)
      setShowSaveError(false)
      return true
    } catch {
      // Not logged: the error can carry stored details. The user stays here and can try again.
      setShowSaveError(true)
      return false
    }
  }

  const onConnect = async () => {
    if (phase === 'connecting') return
    // The button is never disabled; tapping it unticked explains why (wireframes recommendation 9).
    if (!isTicked) {
      setShowTickError(true)
      return
    }
    if (!(await storeDecision(true))) return
    if ((await connect()) === 'continue') goNextWith('granted')
  }

  const onNotNow = async () => {
    if (await storeDecision(false)) setShowNoConsent(true)
  }

  const continueButton = (
    <PrimaryButton label={t('common.continue')} onPress={goNext} testID="onboarding.consent.continue" />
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
            <SecondaryButton label={t('common.skip')} onPress={goNext} testID="onboarding.consent.skipInstall" />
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
        {showSaveError ? (
          <StatusMessage text={t('onboarding.consent.saveError')} testID="onboarding.consent.saveError" />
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
