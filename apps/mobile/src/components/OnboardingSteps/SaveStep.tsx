import { useNavigation, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deletingLineDelayMs, storageNoteKeys } from '../../consts'
import { newNotice, useDelayedFlag, useOnboarding, type Notice, type SignInProvider } from '../../hooks'
import { AppText, LoadingLine, OnboardingScreen, PrimaryButton, StatusMessage } from '../OnboardingParts'
import { EmailSignInForm } from './EmailSignInForm'
import { SignInButtons } from './SignInButtons'

// Screen 9b: save your score. Sign-in is the last step, after the first score (PRD F1); until then the data
// stays on the phone. Apple first on iOS, Google first on Android (wireframe O9b).
// Apple and Google answer "unavailable" until the developer accounts exist (platform-auth); email works when
// the build has a backend. "Unavailable" finishes onboarding on the phone only. Signing in does not start
// sync by itself: nothing syncs without the health-data consent.
export const SaveStep = () => {
  const { t } = useTranslation()
  const router = useRouter()
  const navigation = useNavigation()
  const { services, consentMarket, complete } = useOnboarding()
  const [finishError, setFinishError] = useState<Notice | null>(null)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const showsFinishing = useDelayedFlag(isBusy && isSignedIn, deletingLineDelayMs)
  // The iOS edge swipe is Back too, which does nothing while a sign-in runs.
  const changeBusy = (isNowBusy: boolean) => {
    setIsBusy(isNowBusy)
    navigation.setOptions({ gestureEnabled: !isNowBusy })
  }

  // Signed in already ("I already have an account" before the steps, or finishing failed after a sign-in): only
  // finishing is left. Asked again whenever the account gate has a new answer, and not while a sign-in runs.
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

  const finish = async () => {
    try {
      await complete()
    } catch {
      // Nothing was marked done; the user stays here and can try again.
      setFinishError(newNotice())
      return
    }
    router.replace('/')
  }

  const continueSignedIn = async () => {
    if (isBusy) return
    changeBusy(true)
    await finish()
    changeBusy(false)
  }

  const signIn = async (provider: SignInProvider) => {
    if (isBusy) return null
    if (provider === 'email' && services.emailSignIn) {
      setShowEmailForm(true)
      return null
    }
    changeBusy(true)
    const result = await services.signIn(provider).catch(() => 'unavailable' as const)
    // Another account's sign-in never finishes this person's onboarding (RF-126); the mismatch screen takes over.
    if (result === 'signedIn' || result === 'unavailable') await finish()
    changeBusy(false)
    return result
  }

  return (
    <OnboardingScreen
      step="save"
      testID="onboarding.save"
      title={t('onboarding.save.title')}
      isBusy={isBusy}
      // `finishError` below says it.
      saveErrorReading={finishError ? 'never' : isBusy ? 'wait' : 'now'}
      footer={
        <>
          {isSignedIn ? (
            <>
              {showsFinishing ? <LoadingLine testID="onboarding.save.busy" /> : null}
              <PrimaryButton label={t('common.continue')} onPress={() => void continueSignedIn()} testID="onboarding.save.continue" isBusy={isBusy} />
            </>
          ) : showEmailForm ? null : (
            <SignInButtons
              platform={services.healthAdapter.platform}
              isBusy={isBusy}
              onSignIn={signIn}
              testIDs={{
                apple: 'onboarding.save.signIn.apple',
                google: 'onboarding.save.signIn.google',
                email: 'onboarding.save.signIn.email',
                busy: 'onboarding.save.busy',
              }}
            />
          )}
          <AppText variant="secondary" testID="onboarding.save.storage">
            {t(storageNoteKeys[consentMarket])}
          </AppText>
        </>
      }
    >
      <AppText>{t('onboarding.save.body')}</AppText>
      {showEmailForm && services.emailSignIn && !isSignedIn ? (
        <EmailSignInForm emailSignIn={services.emailSignIn} onSignedIn={finish} onOtherAccount={() => undefined} onBusyChange={changeBusy} testID="onboarding.save.email" />
      ) : null}
      {finishError ? <StatusMessage text={t('onboarding.save.finishError')} notice={finishError} testID="onboarding.save.finishError" /> : null}
    </OnboardingScreen>
  )
}
