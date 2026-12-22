import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOnboarding, useOnboardingNavigation, type OnboardingServices, type SignInProvider } from '../../hooks'
import { stepPaths } from '../../onboardingFlow'
import { AppText, OnboardingFrame, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { EmailSignInForm } from './EmailSignInForm'

export type SignInPanelProps = {
  services: Pick<OnboardingServices, 'healthAdapter' | 'signIn' | 'emailSignIn'>
  onSignedIn: () => void
  // Signed in, but this phone's information belongs to another account (RF-126): the mismatch screen takes over.
  onOtherAccount: () => void
  onBack: () => void
  // Root test ID: `onboarding.signIn` in onboarding, `account.signIn` from Me, the mismatch screen or a lost session.
  testID: string
  body: string
  unavailable: string
}

// The sign-in buttons and the email form, shared by onboarding's "I already have an account" and the sign-in screen
// outside onboarding (RF-29, architecture 5.3.3). Apple first on iOS, Google first on Android.
export const SignInPanel = ({ services, onSignedIn, onOtherAccount, onBack, testID, body, unavailable }: SignInPanelProps) => {
  const { t } = useTranslation()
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
    if (result === 'otherAccount') onOtherAccount()
    else onSignedIn()
  }

  const apple = { label: t('onboarding.save.apple'), onPress: () => void signIn('apple'), testID: `${testID}.apple` }
  const google = { label: t('onboarding.save.google'), onPress: () => void signIn('google'), testID: `${testID}.google` }
  const [first, second] = isIos ? [apple, google] : [google, apple]

  return (
    <OnboardingFrame
      testID={testID}
      title={t('onboarding.signIn.title')}
      onBack={onBack}
      footer={
        showEmailForm ? null : (
          <>
            <PrimaryButton {...first} />
            <SecondaryButton {...second} />
            <SecondaryButton label={t('onboarding.save.email')} onPress={() => void signIn('email')} testID={`${testID}.email`} />
          </>
        )
      }
    >
      <AppText>{body}</AppText>
      {showEmailForm && services.emailSignIn ? (
        <EmailSignInForm emailSignIn={services.emailSignIn} onSignedIn={onSignedIn} onOtherAccount={onOtherAccount} testID={`${testID}.emailForm`} />
      ) : null}
      {showUnavailable ? <StatusMessage text={unavailable} testID={`${testID}.state.unavailable`} /> : null}
    </OnboardingFrame>
  )
}

// Onboarding doesn't go on over another person's answers (RF-126).
const stayOnThisStep = () => undefined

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

  const goBack = () => {
    if (router.canGoBack()) router.back()
    else router.replace(stepPaths.welcome)
  }

  return (
    <SignInPanel
      services={services}
      onSignedIn={goNext}
      onOtherAccount={stayOnThisStep}
      onBack={goBack}
      testID="onboarding.signIn"
      body={t('onboarding.signIn.body')}
      unavailable={t('onboarding.signIn.unavailable')}
    />
  )
}
