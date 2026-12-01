import { useRouter } from 'expo-router'
import { DeleteHealthScreen } from '../components'
import { useOnboarding } from '../hooks'
import { openAppSync } from '../onboardingServices'
import { createAppDeleteHealthData } from '../privacyDeletionServices'

const appDeleteHealthData = createAppDeleteHealthData(openAppSync)

// Me → Privacy and data → "Delete my health information" (F15). Pushed, with its own Back arrow.
const DeleteHealthRoute = () => {
  const router = useRouter()
  const { healthConsent } = useOnboarding()
  return <DeleteHealthScreen deleteHealthData={appDeleteHealthData} isHealthOn={healthConsent === 'granted'} onClose={() => router.back()} />
}

export default DeleteHealthRoute
