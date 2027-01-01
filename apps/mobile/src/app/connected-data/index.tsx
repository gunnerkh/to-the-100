import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { ConnectedDataScreen } from '../../components'
import { connectStepHref } from '../../connectStepReturn'

// Me → Connected data, also tothe100://connected-data. Pushed, with its own Back arrow. A link can open it with nothing
// under it.
const ConnectedDataRoute = () => {
  const router = useRouter()
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/me')), [router])
  return <ConnectedDataScreen onBack={back} onConnect={() => router.push(connectStepHref)} onHelp={() => router.push('/connected-data/help')} />
}

export default ConnectedDataRoute
