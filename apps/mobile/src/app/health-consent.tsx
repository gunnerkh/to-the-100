import { useLocalSearchParams, useRouter } from 'expo-router'
import { appAiConsentGate } from '../aiConsentServices'
import { ConnectHealthScreen, HealthConsentScreen } from '../components'
import { useConnectStep, useOnboarding } from '../hooks'

// The health-data consent as a full-screen modal, opened from Me, Home or an area page when it is off. Agreeing never
// turns AI reading back on (consent ruling 3). After a "yes" the step that connects Apple Health or Health Connect
// takes its place; `?step=connect` (the row in Me and the links) opens that step at once, while health is on.
const HealthConsentRoute = () => {
  const router = useRouter()
  const { step } = useLocalSearchParams<{ step?: string }>()
  const { healthConsent } = useOnboarding()
  const close = () => router.back()
  const connectStep = useConnectStep({ onClose: close, opensAtOnce: step === 'connect' && healthConsent === 'granted' })
  if (connectStep.isOpen) return <ConnectHealthScreen onClose={close} />
  return <HealthConsentScreen gate={appAiConsentGate()} onAgreed={connectStep.onAgreed} onDone={close} />
}

export default HealthConsentRoute
