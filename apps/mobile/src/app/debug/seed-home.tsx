import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { DebugSeedScreen } from '../../components'
import { appSeedFlags, isDebugSeedEnabled } from '../../debugSeed'
import { appDevClock, moveAppOnboardingFinish, saveAppSeedHealthWeights, saveAppSeedPastWeeks, saveAppSeedProfile, saveAppSeedReadings } from '../../debugSeedServices'
import { openAppCheckInStore, openAppQuitPlanStore } from '../../onboardingServices'

// tothe100://debug/seed-home?scenario=sixAreas: writes Maestro test data (debugSeed.ts, docs/qa/e2e.md "Seed link").
// Inert unless this is a development build bundled with EXPO_PUBLIC_E2E_SEED=1: otherwise it only goes to Home.
const SeedHomeRoute = () => {
  const { scenario } = useLocalSearchParams<{ scenario?: string }>()
  const router = useRouter()
  const goHome = useCallback(() => router.replace('/'), [router])

  if (!isDebugSeedEnabled(appSeedFlags())) {
    return <Redirect href="/" />
  }
  return (
    <DebugSeedScreen
      scenario={scenario}
      openCheckInStore={openAppCheckInStore}
      onFinished={goHome}
      clock={appDevClock}
      moveOnboardingFinish={moveAppOnboardingFinish}
      saveSyncedProfile={saveAppSeedProfile}
      saveHealthWeights={saveAppSeedHealthWeights}
      saveReadings={saveAppSeedReadings}
      savePastWeeks={saveAppSeedPastWeeks}
      openQuitPlanStore={openAppQuitPlanStore}
    />
  )
}

// Expo Router requires a default export for route files.
export default SeedHomeRoute
