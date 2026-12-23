import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useOnboarding } from './useOnboarding'

// What screen 3 shows after "Connect". "idle" is the consent form itself.
export type HealthConnectPhase = 'idle' | 'connecting' | 'notInstalled' | 'denied' | 'unsupported'

export type ConnectOutcome = 'continue' | 'stay'

// Connects Apple Health or Health Connect from one screen. Only called after the health-data consent is stored. The
// answer is saved in `useHealthAccess`; here it only changes the screen that asked, while it is still open.
export const useHealthConnection = () => {
  const { services, connectHealth } = useOnboarding()
  const adapter = services.healthAdapter
  const [phase, setPhase] = useState<HealthConnectPhase>('idle')
  const latest = useRef(0)

  // The person left or answered "no": what the phone says later changes nothing here.
  const stopWaiting = useCallback(() => {
    latest.current += 1
    setPhase((current) => (current === 'connecting' ? 'idle' : current))
  }, [])

  useEffect(
    () => () => {
      latest.current += 1
    },
    [],
  )

  const connect = useCallback(async (): Promise<ConnectOutcome> => {
    const attempt = (latest.current += 1)
    setPhase('connecting')
    const answer = await connectHealth()
    if (attempt !== latest.current) return 'stay'
    if (answer === 'error') setPhase('denied')
    else if (answer === 'notInstalled' || answer === 'unsupported' || answer === 'denied') setPhase(answer)
    else setPhase('idle')
    return answer === 'connected' || answer === 'requested' ? 'continue' : 'stay'
  }, [connectHealth])

  // After installing Health Connect from Play, the user comes back and taps Connect again.
  useEffect(() => {
    if (phase !== 'notInstalled') return undefined
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return
      adapter.getPermissionStatus().then(
        (status) => {
          if (status.state !== 'notInstalled') setPhase('idle')
        },
        () => undefined,
      )
    })
    return () => subscription.remove()
  }, [adapter, phase])

  return { phase, connect, stopWaiting }
}
