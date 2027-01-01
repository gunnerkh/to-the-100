import type { TranslationKey } from '@tothe100/core-i18n'
import { useNavigation, useRouter } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { storageNoteKeys } from '../../consts'
import { newNotice, useOnboarding, useOnboardingNavigation, type Notice, type OnboardingServices, type SignInProvider } from '../../hooks'
import { stepPaths } from '../../onboardingFlow'
import { AppText, OnboardingFrame, StatusMessage } from '../OnboardingParts'
import { EmailSignInForm } from './EmailSignInForm'
import { SignInButtons } from './SignInButtons'

const signInProviders: readonly SignInProvider[] = ['apple', 'google', 'email']

export type SignInPanelProps = {
  services: Pick<OnboardingServices, 'healthAdapter' | 'signIn' | 'emailSignIn' | 'canSignInWith'>
  onSignedIn: () => void
  // Signed in, but this phone's information belongs to another account (RF-126): the mismatch screen takes over.
  onOtherAccount: () => void
  onBack: () => void
  // A sign-in is running: Back and Android Back do nothing meanwhile.
  onBusyChange?: (isBusy: boolean) => void
  // Root test ID: `onboarding.signIn` in onboarding, `account.signIn` from Me, the mismatch screen or a lost session.
  testID: string
  body: string
  unavailable: string
  // Where the data is kept, under the buttons (onboarding only).
  storageNoteKey?: TranslationKey
}

// The sign-in buttons and the email form, shared by onboarding's "I already have an account" and the sign-in screen
// outside onboarding (RF-29, architecture 5.3.3). Apple first on iOS, Google first on Android. Only the ways to sign in that this
// build has are shown (RF-276). With none, only a link from outside leads here, and the text says that it isn't ready.
export const SignInPanel = ({ services, onSignedIn, onOtherAccount, onBack, onBusyChange, testID, body, unavailable, storageNoteKey }: SignInPanelProps) => {
  const { t } = useTranslation()
  const [unavailableNotice, setUnavailableNotice] = useState<Notice | null>(null)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const isReady = signInProviders.some((provider) => services.canSignInWith?.(provider) ?? true)
  const changeBusy = (isNowBusy: boolean) => {
    setIsBusy(isNowBusy)
    onBusyChange?.(isNowBusy)
  }

  const signIn = async (provider: SignInProvider) => {
    if (isBusy) return null
    if (provider === 'email' && services.emailSignIn) {
      setUnavailableNotice(null)
      setShowEmailForm(true)
      return null
    }
    changeBusy(true)
    const result = await services.signIn(provider).catch(() => 'unavailable' as const)
    changeBusy(false)
    if (result === 'unavailable') setUnavailableNotice(newNotice())
    else if (result === 'otherAccount') onOtherAccount()
    else if (result === 'signedIn') onSignedIn()
    return result
  }

  return (
    <OnboardingFrame
      testID={testID}
      title={t('onboarding.signIn.title')}
      onBack={onBack}
      isBusy={isBusy}
      footer={
        showEmailForm && !storageNoteKey ? null : (
          <>
            {showEmailForm ? null : (
              <SignInButtons
                platform={services.healthAdapter.platform}
                isBusy={isBusy}
                onSignIn={signIn}
                canSignInWith={services.canSignInWith}
                testIDs={{ apple: `${testID}.apple`, google: `${testID}.google`, email: `${testID}.email`, busy: `${testID}.busy` }}
              />
            )}
            {storageNoteKey ? (
              <AppText variant="secondary" testID="onboarding.signIn.storage">
                {t(storageNoteKey)}
              </AppText>
            ) : null}
          </>
        )
      }
    >
      <AppText>{isReady ? body : unavailable}</AppText>
      {showEmailForm && services.emailSignIn ? (
        <EmailSignInForm
          emailSignIn={services.emailSignIn}
          onSignedIn={onSignedIn}
          onOtherAccount={onOtherAccount}
          onBusyChange={changeBusy}
          testID={`${testID}.emailForm`}
        />
      ) : null}
      {unavailableNotice ? <StatusMessage text={unavailable} notice={unavailableNotice} testID={`${testID}.state.unavailable`} /> : null}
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
  const navigation = useNavigation()
  const { services, consentMarket, healthConsent } = useOnboarding()
  const { goNext } = useOnboardingNavigation('welcome')
  // Someone who signs in here never sees the save step, so its storage line is here too (Dr. Fatima, RF-210 ruling 5).
  // The market comes from a stored answer or the phone's region. Without both, the line names no place.
  const isMarketKnown = healthConsent !== null || services.region !== null
  const hasServer = services.hasBackend ?? true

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
      // The iOS edge swipe is Back too.
      onBusyChange={(isBusy) => navigation.setOptions({ gestureEnabled: !isBusy })}
      testID="onboarding.signIn"
      body={t('onboarding.signIn.body')}
      unavailable={t('onboarding.signIn.unavailable')}
      storageNoteKey={hasServer ? storageNoteKeys[isMarketKnown ? consentMarket : 'az'] : undefined}
    />
  )
}
