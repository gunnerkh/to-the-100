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
  // Leaves the new account's session (the information stays, bound to the earlier account), then opens sign-in in
  // place of this screen, so the person can sign in with the earlier account (RF-29, 5.3.3).
  const signInEarlier = useCallback(() => {
    // A failed sign-out (offline) still opens sign-in; it is not passed on as an unhandled rejection.
    void signOutKeepingData()
      .catch(() => undefined)
      .then(() => router.replace('/sign-in'))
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
