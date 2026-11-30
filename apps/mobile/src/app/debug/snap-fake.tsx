import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo } from 'react'
import { DebugSnapFakeScreen } from '../../components'
import { appSeedFlags, isDebugSeedEnabled } from '../../debugSeed'
import { appAiClient } from '../../snapServices'

// tothe100://debug/snap-fake?scenario=...&plan=plus&counted=N&countedYesterday=N: switches the fake AI client for
// the Maestro Snap or say flows (snapFakeLink.ts, docs/qa/e2e.md "Snap or say flows").
// Inert unless this is a development build bundled with EXPO_PUBLIC_E2E_SEED=1: otherwise it only goes to Home.
const now = () => new Date()

const SnapFakeRoute = () => {
  const params = useLocalSearchParams<Record<string, string | string[]>>()
  const router = useRouter()
  const goHome = useCallback(() => router.replace('/'), [router])
  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  if (!isDebugSeedEnabled(appSeedFlags())) {
    return <Redirect href="/" />
  }
  return <DebugSnapFakeScreen params={params} client={appAiClient()} timeZone={timeZone} now={now} onFinished={goHome} />
}

// Expo Router requires a default export for route files.
export default SnapFakeRoute
