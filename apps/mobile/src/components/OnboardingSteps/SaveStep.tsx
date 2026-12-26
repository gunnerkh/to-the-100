import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deletingLineDelayMs, storageNoteKeys } from '../../consts'
import { newNotice, useDelayedFlag, useFinishOnboarding, useOnboarding, type Notice, type SignInProvider } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { PhoneDrawing } from '../Drawings'
import { AppText, LoadingLine, OnboardingScreen, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { EmailSignInForm } from './EmailSignInForm'
import { FinishFailedScreen } from './FinishFailedScreen'
import { SignInButtons } from './SignInButtons'

// Screen 9b: save your score. Sign-in is the last step, after the first score (PRD F1); until then the data
// stays on the phone. Apple first on iOS, Google first on Android (wireframe O9b).
// Only the ways to sign in that this build has are shown; "Not now" finishes on the phone. A sign-in that is unavailable
// says so and stays here. Signing in does not start sync by itself: nothing syncs without the health-data consent.
// Without a server there is nothing to sign in to: the screen says the information is only on this phone, "Continue"
// finishes, and there is no storage note, because nothing is stored in the EU.
export const SaveStep = () => {
  const { t } = useTranslation()
  const { services, consentMarket, healthConsent } = useOnboarding()
  const { isBusy, changeBusy, finish, finishError, signedInFinishError } = useFinishOnboarding()
  const hasServer = services.hasBackend ?? true
  // Without the health agreement nothing goes to the account, so the screen doesn't offer to save the score there.
  const isHealthOn = canCalculateScore(healthConsent)
  const [unavailable, setUnavailable] = useState<Notice | null>(null)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [isSignedIn, setIsSignedIn] = useState(false)
  // Signed in already: neither other title is true, and nothing but "Continue" is left (Dr. Fatima, 26 Dec 2026).
  const titleKey = !hasServer || isSignedIn ? 'onboarding.save.phoneOnly.title' : isHealthOn ? 'onboarding.save.title' : 'onboarding.save.healthOff.title'
  const showsFinishing = useDelayedFlag(isBusy && (isSignedIn || !hasServer), deletingLineDelayMs)

  // Signed in while this step is open, which the app knows only now: only finishing
  // is left. Someone signed in before never gets here: setup finishes on the step before. Asked again whenever the account gate has a new answer, and not while a sign-in runs.
  useEffect(() => {
    if (isBusy) return undefined
    let isActive = true
    const readSignedIn = () => {
      services.isSignedIn().then(
        (signedIn) => {
          if (isActive) setIsSignedIn(signedIn)
        },
        // The session can't be read now: not known, so nothing changes.
        () => undefined,
      )
    }
    readSignedIn()
    const unsubscribe = services.onAccountChange?.(readSignedIn)
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [services, isBusy])

  // "Continue" (signed in already, or no server) and "Not now".
  const finishNow = async () => {
    if (isBusy) return
    setUnavailable(null)
    changeBusy(true)
    await finish({ isSignedIn })
    changeBusy(false)
  }

  const signIn = async (provider: SignInProvider) => {
    if (isBusy) return null
    setUnavailable(null)
    if (provider === 'email' && services.emailSignIn) {
      setShowEmailForm(true)
      return null
    }
    changeBusy(true)
    const result = await services.signIn(provider).catch(() => 'unavailable' as const)
    // Another account's sign-in never finishes this person's onboarding (RF-126); the mismatch screen takes over.
    if (result === 'signedIn') await finish({ isSignedIn: true })
    if (result === 'unavailable') setUnavailable(newNotice())
    changeBusy(false)
    return result
  }

  if (signedInFinishError) {
    const tryAgain = async () => {
      if (isBusy) return
      changeBusy(true)
      await finish({ isSignedIn: true })
      changeBusy(false)
    }
    return <FinishFailedScreen notice={signedInFinishError} isBusy={isBusy} onTryAgain={() => void tryAgain()} />
  }

  return (
    <OnboardingScreen
      step="save"
      testID="onboarding.save"
      title={t(titleKey)}
      drawing={hasServer ? undefined : <PhoneDrawing testID="onboarding.save.drawing" />}
      isBusy={isBusy}
      // `finishError` below says it.
      saveErrorReading={finishError ? 'never' : isBusy ? 'wait' : 'now'}
      footer={
        <>
          {isSignedIn || !hasServer ? (
            <>
              {showsFinishing ? <LoadingLine testID="onboarding.save.busy" /> : null}
              <PrimaryButton label={t('common.continue')} onPress={() => void finishNow()} testID="onboarding.save.continue" isBusy={isBusy} />
            </>
          ) : (
            <>
              {showEmailForm ? null : (
                <SignInButtons
                  platform={services.healthAdapter.platform}
                  isBusy={isBusy}
                  onSignIn={signIn}
                  canSignInWith={services.canSignInWith}
                  testIDs={{
                    apple: 'onboarding.save.signIn.apple',
                    google: 'onboarding.save.signIn.google',
                    email: 'onboarding.save.signIn.email',
                    busy: 'onboarding.save.busy',
                  }}
                />
              )}
              <SecondaryButton label={t('common.notNow')} onPress={() => void finishNow()} testID="onboarding.save.notNow" isBusy={isBusy} />
            </>
          )}
          {hasServer && isHealthOn && !isSignedIn ? (
            <AppText variant="secondary" testID="onboarding.save.storage">
              {t(storageNoteKeys[consentMarket])}
            </AppText>
          ) : null}
        </>
      }
    >
      {hasServer ? (
        // Signed in: "Sign in to…" isn't true any more.
        isSignedIn ? null : <AppText testID="onboarding.save.body">{t(isHealthOn ? 'onboarding.save.body' : 'onboarding.save.healthOff.body')}</AppText>
      ) : (
        <>
          <AppText>{t('onboarding.save.phoneOnly.body')}</AppText>
          <AppText>{t('onboarding.save.phoneOnly.noRecovery')}</AppText>
        </>
      )}
      {showEmailForm && services.emailSignIn && !isSignedIn ? (
        <EmailSignInForm emailSignIn={services.emailSignIn} onSignedIn={() => finish({ isSignedIn: true })} onOtherAccount={() => undefined} onBusyChange={changeBusy} testID="onboarding.save.email" />
      ) : null}
      {unavailable && !isSignedIn ? <StatusMessage text={t('account.signIn.unavailable')} notice={unavailable} testID="onboarding.save.unavailable" /> : null}
      {finishError && !isSignedIn ? <StatusMessage text={t('onboarding.save.finishError')} notice={finishError} testID="onboarding.save.finishError" /> : null}
    </OnboardingScreen>
  )
}
