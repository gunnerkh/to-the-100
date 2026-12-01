import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { SignOutScreen } from '../components'
import { openAppSync, resetAppServices, signOutKeepingData } from '../onboardingServices'

// "This phone has data from another account" (architecture 5.3.3), opened by the root layout when sync finds that a
// different account is signed in. Nothing syncs while it is open or after it is closed.
const AccountMismatchRoute = () => {
  const router = useRouter()
  const onWiped = useCallback(() => {
    router.dismissAll()
    router.replace('/')
    resetAppServices()
  }, [router])
  // TODO(Sulaman): there is no sign-in entry outside onboarding yet (also needed after a lost session). Until there is,
  // this only leaves the new account's session: the data stays on the phone, bound to the earlier account.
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
    />
  )
}

export default AccountMismatchRoute
