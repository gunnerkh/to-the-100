import { useTranslation } from 'react-i18next'
import { useOnboarding } from '../../hooks'
import { SignInPanel } from '../OnboardingSteps/SignInStep'

export type AccountSignInScreenProps = {
  // Signed in: sync starts by itself (it listens for the new session).
  onSignedIn: () => void
  // Signed in with another account than the one this phone's information belongs to: the account gate has closed the
  // other screens (architecture 5.3.3).
  onOtherAccount: () => void
  onBack: () => void
}

// Sign-in outside onboarding (RF-29, architecture 5.3.3): from Me while signed out, from the mismatch screen's
// "Sign in with the earlier account", and after a lost session. Same buttons and email form as onboarding.
export const AccountSignInScreen = ({ onSignedIn, onOtherAccount, onBack }: AccountSignInScreenProps) => {
  const { t } = useTranslation()
  const { services } = useOnboarding()
  return (
    <SignInPanel
      services={services}
      onSignedIn={onSignedIn}
      onOtherAccount={onOtherAccount}
      onBack={onBack}
      testID="account.signIn"
      body={t('account.signIn.body')}
      unavailable={t('account.signIn.unavailable')}
    />
  )
}
