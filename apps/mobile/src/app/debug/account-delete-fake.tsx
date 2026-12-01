import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { DebugAccountDeleteFakeScreen } from '../../components'
import { appSeedFlags, isDebugSeedEnabled } from '../../debugSeed'

// tothe100://debug/account-delete-fake?scenario=noAnswerThenDeleted|noAnswer|deleted|noAccount[&storePlan=active]:
// fake delete-account answers for the Maestro unknown and done flows (accountDeleteFake.ts, Malik's F20).
// Inert unless this is a development build bundled with EXPO_PUBLIC_E2E_SEED=1: otherwise it only goes to Home.
const AccountDeleteFakeRoute = () => {
  const params = useLocalSearchParams<Record<string, string | string[]>>()
  const router = useRouter()
  const goHome = useCallback(() => router.replace('/'), [router])

  if (!isDebugSeedEnabled(appSeedFlags())) {
    return <Redirect href="/" />
  }
  return <DebugAccountDeleteFakeScreen params={params} onFinished={goHome} />
}

// Expo Router requires a default export for route files.
export default AccountDeleteFakeRoute
