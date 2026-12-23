import { useRouter } from 'expo-router'
import { appAiConsentGate } from '../aiConsentServices'
import { ConnectHealthScreen, CountryScreen } from '../components'
import { useConnectStep } from '../hooks'

// Me → Privacy and data → "Your country" (RF-130). Pushed, with its own Back arrow. After a "yes" to the new country's
// agreement, the Connect step takes this screen's place if the phone isn't connected (RF-154).
const CountryRoute = () => {
  const router = useRouter()
  const close = () => router.back()
  const connectStep = useConnectStep({ onClose: close })
  if (connectStep.isOpen) return <ConnectHealthScreen onClose={close} />
  return <CountryScreen gate={appAiConsentGate()} onAgreed={connectStep.onAgreed} onDone={close} />
}

export default CountryRoute
