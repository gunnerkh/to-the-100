import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo } from 'react'
import { HealthNumberEditScreen } from '../../components'
import { createAppHealthNumberEntryServices } from '../../healthNumberServices'
import { openAppPastReadingsStore } from '../../onboardingServices'

// Change or delete a reading: /health-numbers/<record ID>, from the past readings (health-numbers 7).
const HealthNumberEditRoute = () => {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const services = useMemo(createAppHealthNumberEntryServices, [])
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/health-numbers')), [router])
  const home = useCallback(() => router.replace('/'), [router])
  return <HealthNumberEditScreen id={id} openStore={openAppPastReadingsStore} services={services} onClose={close} onHome={home} />
}

// Expo Router requires a default export for route files.
export default HealthNumberEditRoute
