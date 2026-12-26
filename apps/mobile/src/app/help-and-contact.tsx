import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { Linking } from 'react-native'
import { copyToClipboard } from '../clipboard'
import { HelpContactScreen, type HelpContactServices } from '../components'
import { contactEmail, privacyPolicyUrl, termsUrl } from '../consts'

const createServices = (): HelpContactServices => ({
  contactEmail,
  privacyPolicyUrl,
  termsUrl,
  appVersion: Constants.expoConfig?.version ?? '0.0.0',
  openUrl: (url) => Linking.openURL(url),
  copyText: copyToClipboard,
})

// Me → Help and contact, also tothe100://help-and-contact. Pushed, with its own Back arrow. A link can open it with nothing
// under it.
const HelpAndContactRoute = () => {
  const router = useRouter()
  const services = useMemo(createServices, [])
  return <HelpContactScreen services={services} onNeedHelp={() => router.push('/need-help')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
}

export default HelpAndContactRoute
