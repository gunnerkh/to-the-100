import { useRouter } from 'expo-router'
import { SignOutScreen } from '../components'
import { openAppSync, restartAfterWipe } from '../onboardingServices'
import { createAppOpenSignOutSync } from '../privacyDeletionServices'

const openSignOutSync = createAppOpenSignOutSync(openAppSync)

// Me → Sign out (architecture 5.3.3). After the wipe the app starts again at onboarding screen 1 with "You're signed
// out." once: the root layout remounts its providers on the reset, and the tabs redirect to onboarding because the new
// database has no answers.
const SignOutRoute = () => {
  const router = useRouter()
  return <SignOutScreen variant="signOut" openSync={openSignOutSync} onWiped={restartAfterWipe} onClose={() => router.back()} />
}

export default SignOutRoute
