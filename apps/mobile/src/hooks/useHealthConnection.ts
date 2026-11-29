import type { HealthPermissionStatus } from '@tothe100/platform-health'
import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import type { HealthConnection } from '../onboardingAnswers'
import { useOnboarding } from './useOnboarding'

// What screen 3 shows after "Connect". "idle" is the consent form itself.
export type HealthConnectPhase = 'idle' | 'connecting' | 'notInstalled' | 'denied' | 'unsupported'

export type ConnectOutcome = 'continue' | 'stay'

const connectionAfterRequest = (platform: 'ios' | 'android', result: HealthPermissionStatus): HealthConnection => {
  if (result.state === 'granted') return 'connected'
  // iOS never says whether read access was allowed, so the request itself is the result.
  return platform === 'ios' ? 'requested' : 'denied'
}

const phaseFor = (connection: HealthConnection): HealthConnectPhase => {
  if (connection === 'notInstalled' || connection === 'unsupported' || connection === 'denied') return connection
  return 'idle'
}

// Connects Apple Health or Health Connect. Only called after the health-data consent box is ticked.
export const useHealthConnection = () => {
  const { services, update } = useOnboarding()
  const adapter = services.healthAdapter
  const [phase, setPhase] = useState<HealthConnectPhase>('idle')

  const finish = useCallback(
    (connection: HealthConnection): ConnectOutcome => {
      update((answers) => ({ ...answers, healthConnection: connection }))
      setPhase(phaseFor(connection))
      return phaseFor(connection) === 'idle' ? 'continue' : 'stay'
    },
    [update],
  )

  const connect = useCallback(async (): Promise<ConnectOutcome> => {
    setPhase('connecting')
    try {
      const status = await adapter.getPermissionStatus()
      if (status.state === 'notInstalled' || status.state === 'unsupported') return finish(status.state)
      if (status.state === 'granted') return finish('connected')
      if (!status.canRequest) return finish(adapter.platform === 'ios' ? 'requested' : 'denied')
      const result = await adapter.requestPermissions()
      return finish(connectionAfterRequest(adapter.platform, result))
    } catch {
      // Treated like a denial: the user can add things by hand and connect later in Me.
      return finish('denied')
    }
  }, [adapter, finish])

  // After installing Health Connect from Play, the user comes back and taps Connect again.
  useEffect(() => {
    if (phase !== 'notInstalled') return undefined
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return
      void adapter.getPermissionStatus().then((status) => {
        if (status.state !== 'notInstalled') setPhase('idle')
      })
    })
    return () => subscription.remove()
  }, [adapter, phase])

  return { phase, connect, reset: () => setPhase('idle') }
}
