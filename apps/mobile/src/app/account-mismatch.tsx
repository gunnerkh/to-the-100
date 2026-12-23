import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { SignOutScreen } from '../components'
import { useIsSignedInNow } from '../hooks'
import { appAccountGate, markWelcomeNotice, openAppSync, readEarlierSignInMethod, requestAppRestart, signOutKeepingData } from '../onboardingServices'
import { createAppOpenSignOutSync } from '../privacyDeletionServices'
import { needHelpPath } from '../routeGate'

const openSignOutSync = createAppOpenSignOutSync(openAppSync)

// "This phone has information from another account" (architecture 5.3.3), shown by the root layout while the account
// gate says so, and gone when it no longer does (RF-126): nothing navigates to it or away. Nothing syncs meanwhile.
// After the delete the person lands on onboarding screen 1, still signed in as the new account, with the done notice
// once (5.3.3 decided 4 Dec, item 4).
const AccountMismatchRoute = () => {
  const router = useRouter()
  const isSignedIn = useIsSignedInNow(appAccountGate())
  const onWiped = useCallback(() => {
    void markWelcomeNotice('mismatchDone')
      .catch(() => undefined)
      .then(requestAppRestart)
  }, [])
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
      openSync={openSignOutSync}
      onWiped={onWiped}
      // Never called: this screen has no ✕, and Back goes one step back inside it.
      onClose={() => undefined}
      onSignInEarlier={signInEarlier}
      readSignInMethod={readEarlierSignInMethod}
      isSignedIn={isSignedIn}
      onNeedHelp={() => router.push(needHelpPath)}
    />
  )
}

export default AccountMismatchRoute
