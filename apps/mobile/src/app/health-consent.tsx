import { useRouter } from 'expo-router'
import { HealthConsentScreen } from '../components'
import { appAiConsentGate } from '../aiConsentServices'

// The health-data consent as a full-screen modal, opened from Me → Privacy and data when it is off. Agreeing never
// turns AI reading back on (consent ruling 3).
const HealthConsentRoute = () => {
  const router = useRouter()
  return <HealthConsentScreen gate={appAiConsentGate()} onDone={() => router.back()} />
}

export default HealthConsentRoute
