import { Linking, Platform } from 'react-native'
import { createHealthConnectAdapter } from './healthConnectAdapter'
import { createHealthKitAdapter } from './healthKitAdapter'
import type { HealthAdapter } from './types'

// The only entry point the app needs. Each native library is only called on its own platform.
export const createHealthAdapter = (): HealthAdapter =>
  Platform.OS === 'ios' ? createHealthKitAdapter(() => Linking.openSettings()) : createHealthConnectAdapter()
