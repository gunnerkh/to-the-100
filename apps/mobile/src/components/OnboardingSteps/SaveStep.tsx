import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { consentMarketFor, storageNoteKeys } from '../../consts'
import { useOnboarding, type SignInProvider } from '../../hooks'
import { AppText, OnboardingScreen, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { EmailSignInForm } from './EmailSignInForm'

// Screen 9b: save your score. Sign-in is the last step, after the first score (PRD F1); until then the data
// stays on the phone. Apple first on iOS, Google first on Android (wireframe O9b).
// Apple and Google answer "unavailable" until the developer accounts exist (platform-auth); email works when
// the build has a backend. "Unavailable" finishes onboarding on the phone only. Signing in does not start
// sync by itself: nothing syncs without the health-data consent.
export const SaveStep = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const { services, complete } = useOnboarding()
  const [showSaveError, setShowSaveError] = useState(false)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [isSignedIn, setIsSignedIn] = useState(false)
  const isIos = services.healthAdapter.platform === 'ios'

  // Signed in already ("I already have an account" before the steps): only finishing is left.
  useEffect(() => {
    let isActive = true
    services.isSignedIn().then(
      (signedIn) => {
        if (isActive) setIsSignedIn(signedIn)
      },
      // The session can't be read now: not known, so nothing changes.
      () => undefined,
    )
    return () => {
      isActive = false
    }
  }, [services])

  const finish = async () => {
    try {
      await complete()
    } catch {
      // Nothing was marked done; the user stays here and can try again.
      setShowSaveError(true)
      return
    }
    router.replace('/')
  }

  const signIn = async (provider: SignInProvider) => {
    if (provider === 'email' && services.emailSignIn) {
      setShowEmailForm(true)
      return
    }
    const result = await services.signIn(provider)
    // Another account's sign-in never finishes this person's onboarding (RF-126); the mismatch screen takes over.
    if (result === 'cancelled' || result === 'otherAccount') return
    await finish()
  }

  const apple = { label: t('onboarding.save.apple'), onPress: () => void signIn('apple'), testID: 'onboarding.save.signIn.apple' }
  const google = { label: t('onboarding.save.google'), onPress: () => void signIn('google'), testID: 'onboarding.save.signIn.google' }
  const [first, second] = isIos ? [apple, google] : [google, apple]

  const providerButtons = (
    <>
      <PrimaryButton {...first} />
      <SecondaryButton {...second} />
      <SecondaryButton label={t('onboarding.save.email')} onPress={() => void signIn('email')} testID="onboarding.save.signIn.email" />
    </>
  )

  return (
    <OnboardingScreen
      step="save"
      testID="onboarding.save"
      title={t('onboarding.save.title')}
      footer={
        <>
          {isSignedIn ? (
            <PrimaryButton label={t('common.continue')} onPress={() => void finish()} testID="onboarding.save.continue" />
          ) : showEmailForm ? null : (
            providerButtons
          )}
          <AppText variant="secondary" testID="onboarding.save.storage">
            {t(storageNoteKeys[consentMarketFor(services.region)])}
          </AppText>
        </>
      }
    >
      <AppText>{t('onboarding.save.body')}</AppText>
      {showEmailForm && services.emailSignIn && !isSignedIn ? (
        <EmailSignInForm emailSignIn={services.emailSignIn} onSignedIn={() => void finish()} onOtherAccount={() => undefined} testID="onboarding.save.email" />
      ) : null}
      {showSaveError ? <StatusMessage text={t('onboarding.save.finishError')} testID="onboarding.save.finishError" /> : null}
    </OnboardingScreen>
  )
}
