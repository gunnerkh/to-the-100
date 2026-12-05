import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { FocusDetailScreen } from '../components'

// Focus detail (focus-detail 3): /focus, deep link tothe100://focus. Opened with nothing under it, Back goes to Home.
const FocusRoute = () => {
  const router = useRouter()
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
  const home = useCallback(() => router.replace('/'), [router])
  return (
    <FocusDetailScreen
      onBack={back}
      onClose={home}
      onChange={() => router.push({ pathname: '/focus-picker', params: { mode: 'change' } })}
      onChoose={() => router.push('/focus-picker')}
    />
  )
}

export default FocusRoute
