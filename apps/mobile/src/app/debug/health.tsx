import { createHealthAdapter } from '@tothe100/platform-health'
import Constants from 'expo-constants'
import { Redirect } from 'expo-router'
import { useMemo } from 'react'
import { Platform } from 'react-native'
import { HealthDebugScreen } from '../../components'

// Development builds only (`__DEV__`). Release builds redirect home, so testers reach it from the
// Me tab or tothe100://debug/health on a development build.
const HealthDebugRoute = () => {
  const adapter = useMemo(() => createHealthAdapter(), [])
  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])
  const meta = useMemo(
    () => ({ osVersion: `${Platform.OS} ${String(Platform.Version)}`, appVersion: Constants.expoConfig?.version ?? '?' }),
    [],
  )

  if (!__DEV__) {
    return <Redirect href="/" />
  }
  return <HealthDebugScreen adapter={adapter} timeZone={timeZone} meta={meta} />
}

// Expo Router requires a default export for route files.
export default HealthDebugRoute
