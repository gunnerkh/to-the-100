import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { FocusPickerScreen } from '../components'

// Home's "Choose a focus": the weekly review's focus picker on its own.
const FocusPickerRoute = () => {
  const router = useRouter()
  const close = useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [router])
  return <FocusPickerScreen onClose={close} />
}

export default FocusPickerRoute
