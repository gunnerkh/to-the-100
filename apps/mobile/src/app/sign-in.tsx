import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { AccountSignInScreen } from '../components'

// Sign-in outside onboarding (RF-29, architecture 5.3.3): Me while signed out, the mismatch screen, a lost session.
const SignInRoute = () => {
  const router = useRouter()
  const close = useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [router])
  return <AccountSignInScreen onSignedIn={close} onBack={close} />
}

export default SignInRoute
