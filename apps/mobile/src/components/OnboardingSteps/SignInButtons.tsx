import { useRef, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Pressable } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { deletingLineDelayMs } from '../../consts'
import { useDelayedFlag, type SignInProvider, type SignInResult } from '../../hooks'
import { LoadingLine, PrimaryButton, SecondaryButton } from '../OnboardingParts'

type ButtonRef = ComponentRef<typeof Pressable>

export type SignInButtonsProps = {
  // Apple first on iOS, Google first on Android (wireframe O9b).
  platform: 'ios' | 'android'
  // A sign-in is running, from the tap until its answer (other-screens 3, "While someone signs in").
  isBusy: boolean
  // Null when no sign-in ran (the email form opened).
  onSignIn: (provider: SignInProvider) => Promise<SignInResult | null>
  // Literal at the caller, so the e2e ID check sees them.
  testIDs: Record<SignInProvider | 'busy', string>
  // Leaves out a way to sign in that this build doesn't have. Left out: all three show (tests).
  canSignInWith?: (provider: SignInProvider) => boolean
}

// The sign-in buttons of onboarding's sign-in, its save step and the sign-in screen outside onboarding.
export const SignInButtons = ({ platform, isBusy, onSignIn, testIDs, canSignInWith = () => true }: SignInButtonsProps) => {
  const { t } = useTranslation()
  const showsLoading = useDelayedFlag(isBusy, deletingLineDelayMs)
  const appleRef = useRef<ButtonRef | null>(null)
  const googleRef = useRef<ButtonRef | null>(null)
  const emailRef = useRef<ButtonRef | null>(null)
  const refs = { apple: appleRef, google: googleRef, email: emailRef }

  const press = async (provider: SignInProvider) => {
    // Nothing is said after a cancel, so screen-reader focus goes back to where the person was.
    if ((await onSignIn(provider)) === 'cancelled') focusOn(refs[provider])
  }

  const apple = { provider: 'apple' as const, label: t('onboarding.save.apple'), onPress: () => void press('apple'), testID: testIDs.apple, ref: appleRef }
  const google = { provider: 'google' as const, label: t('onboarding.save.google'), onPress: () => void press('google'), testID: testIDs.google, ref: googleRef }
  const email = { provider: 'email' as const, label: t('onboarding.save.email'), onPress: () => void press('email'), testID: testIDs.email, ref: emailRef }
  const inOrder = platform === 'ios' ? [apple, google, email] : [google, apple, email]
  const shown = inOrder.filter(({ provider }) => canSignInWith(provider))

  return (
    <>
      {showsLoading ? <LoadingLine testID={testIDs.busy} /> : null}
      {shown.map(({ provider, ...button }, index) =>
        index === 0 ? <PrimaryButton key={provider} {...button} isBusy={isBusy} /> : <SecondaryButton key={provider} {...button} isBusy={isBusy} />,
      )}
    </>
  )
}
