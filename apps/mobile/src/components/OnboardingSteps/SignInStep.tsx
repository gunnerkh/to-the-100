import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOnboarding, type SignInProvider } from '../../hooks'
import { stepPaths } from '../../onboardingFlow'
import { AppText, OnboardingFrame, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'

type Notice = 'unavailable' | 'finishError' | null

// "I already have an account" (Kataoka, 29 Nov): sign-in outside the numbered steps, so there is no
// progress bar and Back returns to welcome. The saved onboarding step stays on welcome.
// TODO(Gunduz): Supabase Auth is not built, so sign-in answers "unavailable" and nothing is finished here:
// finishing without the consent screen would skip the health-data consent. Restore the account here later.
export const SignInStep = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const { services, complete } = useOnboarding()
  const [notice, setNotice] = useState<Notice>(null)
  const isIos = services.healthAdapter.platform === 'ios'

  const signIn = async (provider: SignInProvider) => {
    const result = await services.signIn(provider)
    if (result === 'cancelled') return
    if (result === 'unavailable') {
      setNotice('unavailable')
      return
    }
    try {
      await complete()
    } catch {
      setNotice('finishError')
      return
    }
    router.replace('/')
  }

  const goBack = () => {
    if (router.canGoBack()) router.back()
    else router.replace(stepPaths.welcome)
  }

  const apple = { label: t('onboarding.save.apple'), onPress: () => void signIn('apple'), testID: 'onboarding.signIn.apple' }
  const google = { label: t('onboarding.save.google'), onPress: () => void signIn('google'), testID: 'onboarding.signIn.google' }
  const [first, second] = isIos ? [apple, google] : [google, apple]

  return (
    <OnboardingFrame
      testID="onboarding.signIn"
      title={t('onboarding.signIn.title')}
      onBack={goBack}
      footer={
        <>
          <PrimaryButton {...first} />
          <SecondaryButton {...second} />
          <SecondaryButton label={t('onboarding.save.email')} onPress={() => void signIn('email')} testID="onboarding.signIn.email" />
        </>
      }
    >
      <AppText>{t('onboarding.signIn.body')}</AppText>
      {notice === 'unavailable' ? (
        <StatusMessage text={t('onboarding.signIn.unavailable')} testID="onboarding.signIn.state.unavailable" />
      ) : null}
      {notice === 'finishError' ? (
        <StatusMessage text={t('onboarding.save.finishError')} testID="onboarding.signIn.state.finishError" />
      ) : null}
    </OnboardingFrame>
  )
}
