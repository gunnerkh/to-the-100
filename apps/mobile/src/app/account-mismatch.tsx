import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { SignOutScreen } from '../components'
import { markWelcomeNotice, openAppSync, readEarlierSignInMethod, resetAppServices, signOutKeepingData } from '../onboardingServices'

// "This phone has information from another account" (architecture 5.3.3), opened by the root layout when sync finds
// that a different account is signed in. Nothing syncs while it is open. After the delete the person lands on
// onboarding screen 1, still signed in as the new account, with the done notice once (5.3.3 decided 4 Dec, item 4).
const AccountMismatchRoute = () => {
  const router = useRouter()
  const onWiped = useCallback(() => {
    void markWelcomeNotice('mismatchDone')
      .catch(() => undefined)
      .then(() => {
        router.dismissAll()
        router.replace('/')
        resetAppServices()
      })
  }, [router])
  // TODO(Sulaman): there is no sign-in entry outside onboarding yet (also needed after a lost session; 5.3.3 round 25
  // list). Until there is, this only leaves the new account's session: the information stays, bound to the earlier
  // account.
  const signInEarlier = useCallback(() => {
    void signOutKeepingData().finally(() => router.back())
  }, [router])
  return (
    <SignOutScreen
      variant="accountMismatch"
      openSync={openAppSync}
      onWiped={onWiped}
      onClose={() => router.back()}
      onSignInEarlier={signInEarlier}
      readSignInMethod={readEarlierSignInMethod}
    />
  )
}

export default AccountMismatchRoute
