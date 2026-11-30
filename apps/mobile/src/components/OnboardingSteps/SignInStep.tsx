import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOnboarding, useOnboardingNavigation, type SignInProvider } from '../../hooks'
import { stepPaths } from '../../onboardingFlow'
import { AppText, OnboardingFrame, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { EmailSignInForm } from './EmailSignInForm'

// "I already have an account" (Kataoka, 29 Nov): sign-in outside the numbered steps, so there is no
// progress bar and Back returns to welcome. The saved onboarding step stays on welcome.
// After signing in, onboarding goes on from the first step: finishing here would skip the health-data
// consent, and without it nothing syncs (so nothing can be restored either).
// TODO(Hirao, Sulaman): restore an account that already has onboarding answers (status "Still open").
export const SignInStep = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const { services } = useOnboarding()
  const { goNext } = useOnboardingNavigation('welcome')
  const [showUnavailable, setShowUnavailable] = useState(false)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const isIos = services.healthAdapter.platform === 'ios'

  const signIn = async (provider: SignInProvider) => {
    if (provider === 'email' && services.emailSignIn) {
      setShowUnavailable(false)
      setShowEmailForm(true)
      return
    }
    const result = await services.signIn(provider)
    if (result === 'cancelled') return
    if (result === 'unavailable') {
      setShowUnavailable(true)
      return
    }
    goNext()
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
        showEmailForm ? null : (
          <>
            <PrimaryButton {...first} />
            <SecondaryButton {...second} />
            <SecondaryButton label={t('onboarding.save.email')} onPress={() => void signIn('email')} testID="onboarding.signIn.email" />
          </>
        )
      }
    >
      <AppText>{t('onboarding.signIn.body')}</AppText>
      {showEmailForm && services.emailSignIn ? (
        <EmailSignInForm emailSignIn={services.emailSignIn} onSignedIn={goNext} testID="onboarding.signIn.emailForm" />
      ) : null}
      {showUnavailable ? <StatusMessage text={t('onboarding.signIn.unavailable')} testID="onboarding.signIn.state.unavailable" /> : null}
    </OnboardingFrame>
  )
}
