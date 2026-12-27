import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { PastReadingsScreen } from '../../components'
import { openAppPastReadingsStore } from '../../onboardingServices'

// Past readings: /health-numbers, tothe100://health-numbers (health-numbers 6). Opened with nothing under it, Back goes to
// Home.
const PastReadingsRoute = () => {
  const router = useRouter()
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
  const home = useCallback(() => router.replace('/'), [router])
  return (
    <PastReadingsScreen
      openStore={openAppPastReadingsStore}
      onAdd={(number) => router.push(number ? { pathname: '/health-numbers/add', params: { number } } : '/health-numbers/add')}
      onOpen={(id) => router.push({ pathname: '/health-numbers/[id]', params: { id } })}
      onBack={back}
      onHome={home}
    />
  )
}

// Expo Router requires a default export for route files.
export default PastReadingsRoute
