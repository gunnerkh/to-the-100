import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOnboarding, type SignInProvider } from '../../hooks'
import { AppText, OnboardingScreen, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'

// Screen 9b: save your score. Sign-in is the last step, after the first score (PRD F1); until then the data
// stays on the phone. Apple first on iOS, Google first on Android (wireframe O9b).
// TODO(Gunduz): Supabase Auth is not built. The injected signIn returns "unavailable" and onboarding
// finishes on the phone only.
export const SaveStep = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const { services, complete } = useOnboarding()
  const [showSaveError, setShowSaveError] = useState(false)
  const isIos = services.healthAdapter.platform === 'ios'

  const signIn = async (provider: SignInProvider) => {
    if ((await services.signIn(provider)) === 'cancelled') return
    try {
      await complete()
    } catch {
      // Nothing was marked done; the user stays here and can try again.
      setShowSaveError(true)
      return
    }
    router.replace('/')
  }

  const apple = { label: t('onboarding.save.apple'), onPress: () => void signIn('apple'), testID: 'onboarding.rhythm.signIn.apple' }
  const google = { label: t('onboarding.save.google'), onPress: () => void signIn('google'), testID: 'onboarding.rhythm.signIn.google' }
  // Sign-in test IDs keep the rhythm prefix of docs/qa/e2e.md 4, where 9a and 9b are one screen.
  const [first, second] = isIos ? [apple, google] : [google, apple]

  return (
    <OnboardingScreen
      step="save"
      testID="onboarding.save"
      title={t('onboarding.save.title')}
      footer={
        <>
          <PrimaryButton {...first} />
          <SecondaryButton {...second} />
          <SecondaryButton
            label={t('onboarding.save.email')}
            onPress={() => void signIn('email')}
            testID="onboarding.rhythm.signIn.email"
          />
          <AppText variant="secondary">{t('onboarding.save.storageNote')}</AppText>
        </>
      }
    >
      <AppText>{t('onboarding.save.body')}</AppText>
      {showSaveError ? <StatusMessage text={t('onboarding.save.finishError')} testID="onboarding.save.finishError" /> : null}
    </OnboardingScreen>
  )
}
