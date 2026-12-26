import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { MeasureListScreen } from '../../components'

// Profile → Weight: /profile/weights (docs/design/profile.md 6).
const WeightsRoute = () => {
  const router = useRouter()
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/profile')), [router])
  return <MeasureListScreen kind="weight" onAdd={() => router.push({ pathname: '/add/[question]', params: { question: 'weight' } })} onClose={close} />
}

// Expo Router requires a default export for route files.
export default WeightsRoute
