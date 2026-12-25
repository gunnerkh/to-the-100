import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { CheckInFinishedScreen } from '../components'

// Takes the check-in's place in the stack, so going back shows the screen the check-in was opened from.
const CheckInFinishedRoute = () => {
  const router = useRouter()
  const close = useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [router])
  return <CheckInFinishedScreen onClose={close} />
}

export default CheckInFinishedRoute
