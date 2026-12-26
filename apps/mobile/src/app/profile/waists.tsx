import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { MeasureListScreen } from '../../components'

// Profile → Waist: /profile/waists (docs/design/profile.md 6).
const WaistsRoute = () => {
  const router = useRouter()
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/profile')), [router])
  return <MeasureListScreen kind="waist" onAdd={() => router.push({ pathname: '/add/[question]', params: { question: 'waist' } })} onClose={close} />
}

// Expo Router requires a default export for route files.
export default WaistsRoute
