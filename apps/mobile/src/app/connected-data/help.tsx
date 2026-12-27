import { useRouter } from 'expo-router'
import { ConnectedDataHelpScreen } from '../../components'

// iPhone: the steps in the Health app, opened from Connected data.
const ConnectedDataHelpRoute = () => {
  const router = useRouter()
  return <ConnectedDataHelpScreen onBack={() => (router.canGoBack() ? router.back() : router.replace('/connected-data'))} />
}

export default ConnectedDataHelpRoute
