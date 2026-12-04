import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { SignOutScreen } from '../components'
import { markWelcomeNotice, openAppSync, resetAppServices } from '../onboardingServices'

// Me → Sign out (architecture 5.3.3). After the wipe the app starts again at onboarding screen 1 with "You're signed
// out." once: the root layout remounts its providers on the reset, and the tabs redirect to onboarding because the new
// database has no answers.
const SignOutRoute = () => {
  const router = useRouter()
  const onWiped = useCallback(() => {
    void markWelcomeNotice('signedOut')
      .catch(() => undefined)
      .then(() => {
        router.dismissAll()
        router.replace('/')
        resetAppServices()
      })
  }, [router])
  return <SignOutScreen variant="signOut" openSync={openAppSync} onWiped={onWiped} onClose={() => router.back()} />
}

export default SignOutRoute
