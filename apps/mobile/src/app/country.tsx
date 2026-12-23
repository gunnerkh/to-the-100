import { useRouter } from 'expo-router'
import { CountryScreen } from '../components'
import { appAiConsentGate } from '../aiConsentServices'

// Me → Privacy and data → "Your country" (RF-130). Pushed, with its own Back arrow.
const CountryRoute = () => {
  const router = useRouter()
  return <CountryScreen gate={appAiConsentGate()} onDone={() => router.back()} />
}

export default CountryRoute
