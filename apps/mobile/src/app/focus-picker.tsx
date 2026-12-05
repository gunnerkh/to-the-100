import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { FocusPickerScreen } from '../components'

// Home's "Choose a focus" and focus detail's "Change focus" (`?mode=change`): the weekly review's focus picker on its own.
const FocusPickerRoute = () => {
  const router = useRouter()
  const { mode } = useLocalSearchParams<{ mode?: string }>()
  const close = useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [router])
  return <FocusPickerScreen onClose={close} mode={mode === 'change' ? 'change' : 'choose'} />
}

export default FocusPickerRoute
