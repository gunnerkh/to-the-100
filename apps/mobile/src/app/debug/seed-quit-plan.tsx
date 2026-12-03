import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { DebugQuitPlanSeedScreen } from '../../components'
import { appSeedFlags, isDebugSeedEnabled } from '../../debugSeed'
import { appDevClock } from '../../debugSeedServices'
import { openAppCheckInStore, openAppQuitPlanStore } from '../../onboardingServices'
import type { QuitPlanSeedParams } from '../../quitPlanSeed'

// tothe100://debug/seed-quit-plan?tobacco=vape&quitDate=YYYY-MM-DD&today=YYYY-MM-DD&slips=…&yes=… (or ?today= alone):
// writes quit-plan test data for Maestro (quitPlanSeed.ts; Malik's quit-plan test plan, QF1). Inert unless this is a
// development build bundled with EXPO_PUBLIC_E2E_SEED=1: otherwise it only goes to Home.
const SeedQuitPlanRoute = () => {
  const params = useLocalSearchParams<QuitPlanSeedParams>()
  const router = useRouter()
  const goHome = useCallback(() => router.replace('/'), [router])

  if (!isDebugSeedEnabled(appSeedFlags())) {
    return <Redirect href="/" />
  }
  return (
    <DebugQuitPlanSeedScreen
      params={params}
      openCheckInStore={openAppCheckInStore}
      openQuitPlanStore={openAppQuitPlanStore}
      clock={appDevClock}
      onFinished={goHome}
    />
  )
}

// Expo Router requires a default export for route files.
export default SeedQuitPlanRoute
