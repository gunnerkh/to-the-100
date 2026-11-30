import { useRouter } from 'expo-router'
import { AiConsentScreen } from '../components'
import { appAiConsentGate } from '../aiConsentServices'

// The AI reading consent as a full-screen modal, opened from Me → Privacy and data when AI reading is off
// (snap-confirm 15.4). Snap or say shows the same screen inside its own modal.
const AiConsentRoute = () => {
  const router = useRouter()
  return <AiConsentScreen gate={appAiConsentGate()} onDone={() => router.back()} />
}

export default AiConsentRoute
