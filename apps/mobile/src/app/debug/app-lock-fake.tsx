import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { storeAppLockFake } from '../../appLockFakeStore'
import { DebugAppLockFakeScreen } from '../../components'
import { appSeedFlags, isDebugSeedEnabled } from '../../debugSeed'

// tothe100://debug/app-lock-fake?auth=succeed|cancel|cancelAutomatic&screenLock=set|none: the fake system prompt for
// the Maestro app lock flows (appLockFake.ts, Malik's L1). Inert unless this is a development build bundled with
// EXPO_PUBLIC_E2E_SEED=1: otherwise it only goes to Home and stores nothing.
const AppLockFakeRoute = () => {
  const params = useLocalSearchParams<Record<string, string | string[]>>()
  const router = useRouter()
  const goHome = useCallback(() => router.replace('/'), [router])

  if (!isDebugSeedEnabled(appSeedFlags())) {
    return <Redirect href="/" />
  }
  return <DebugAppLockFakeScreen params={params} store={storeAppLockFake} onFinished={goHome} />
}

// Expo Router requires a default export for route files.
export default AppLockFakeRoute
