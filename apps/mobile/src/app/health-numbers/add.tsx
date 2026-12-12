import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo } from 'react'
import { HealthNumberEntryScreen } from '../../components'
import { isHealthNumberId } from '../../healthNumberEntry'
import { createAppHealthNumberEntryServices } from '../../healthNumberServices'

// Add a reading: /health-numbers/add?number=bloodPressure, tothe100://health-numbers/add?number=… (health-numbers 3).
// No number, or one the app doesn't know: the chooser. Opened with nothing under it, it closes to Home.
const HealthNumberAddRoute = () => {
  const router = useRouter()
  const { number } = useLocalSearchParams<{ number?: string }>()
  const services = useMemo(createAppHealthNumberEntryServices, [])
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
  const home = useCallback(() => router.replace('/'), [router])
  return <HealthNumberEntryScreen number={isHealthNumberId(number) ? number : null} services={services} onClose={close} onHome={home} />
}

// Expo Router requires a default export for route files.
export default HealthNumberAddRoute
