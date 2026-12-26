import { useRouter } from 'expo-router'
import { LanguageScreen } from '../components'
import { appLanguage } from '../i18n'
import { appUnits } from '../units'

// Me → Language and units, also tothe100://language. Pushed, with its own Back arrow. A link can open it with nothing under it.
const LanguageRoute = () => {
  const router = useRouter()
  return <LanguageScreen setting={appLanguage} units={appUnits} onDone={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
}

export default LanguageRoute
