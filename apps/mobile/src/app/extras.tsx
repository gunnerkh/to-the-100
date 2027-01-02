import { useRouter } from 'expo-router'
import { ExtrasScreen } from '../components'
import { appExtrasEveryDay } from '../extras'

// Me → Extras, also tothe100://extras. Pushed, with its own Back arrow. A link can open it with nothing under it.
const ExtrasRoute = () => {
  const router = useRouter()
  return <ExtrasScreen setting={appExtrasEveryDay} onDone={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
}

export default ExtrasRoute
