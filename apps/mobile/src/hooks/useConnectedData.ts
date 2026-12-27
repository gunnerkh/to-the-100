import { toLocalDateKey } from '@tothe100/platform-health'
import { useCallback, useEffect, useState } from 'react'
import { readConnectedData, type ConnectedRow } from '../connectedData'
import { canCalculateScore } from '../onboardingFlow'
import { useOnboarding } from './useOnboarding'

export type ConnectedDataView =
  | { kind: 'loading' }
  // The phone's status or a reading failed, or the delete protection held the reading back.
  | { kind: 'error' }
  // Health information is off or paused.
  | { kind: 'healthOff' }
  | { kind: 'unsupported' }
  // Health Connect is missing or too old.
  | { kind: 'notInstalled' }
  // `wasConnected`: every item was turned off later, so something may be saved.
  | { kind: 'notConnected'; wasConnected: boolean }
  | { kind: 'ready'; rows: readonly ConnectedRow[]; today: string }

type Reading = Extract<ConnectedDataView, { kind: 'loading' | 'error' | 'ready' }>

const loading: Reading = { kind: 'loading' }

export type ConnectedData = { view: ConnectedDataView; tryAgain: () => void }

/**
 * What Connected data shows (connected-data.md 4). Read when the screen opens and after each check of the phone's status,
 * which comes with every return to the app. The rows on screen stay until the new ones are there, but not after a health
 * erase: they show what was deleted.
 */
export const useConnectedData = (): ConnectedData => {
  const { status, answers, healthConsent, healthLink, healthStatus, healthCheckCount, answersHealthEraseCount, checkHealthStatus, services, retry } = useOnboarding()
  const [read, setRead] = useState<{ reading: Reading; eraseCount: number | undefined }>({ reading: loading, eraseCount: answersHealthEraseCount })
  const reading = read.eraseCount === answersHealthEraseCount ? read.reading : loading
  const [isTrying, setIsTrying] = useState(false)
  const permission = healthLink === 'connected' ? healthStatus : undefined

  useEffect(() => {
    const setReading = (next: Reading) => setRead({ reading: next, eraseCount: answersHealthEraseCount })
    if (!permission) {
      setReading(loading)
      return undefined
    }
    let isActive = true
    const now = services.now()
    readConnectedData({ adapter: services.healthAdapter, permission, now, readFloor: services.healthImportFloor }).then(
      (rows) => {
        if (isActive) setReading({ kind: 'ready', rows, today: toLocalDateKey(now) })
      },
      // Not logged: the error can carry health details.
      () => {
        if (isActive) setReading({ kind: 'error' })
      },
    )
    return () => {
      isActive = false
    }
  }, [permission, healthCheckCount, answersHealthEraseCount, services])

  const tryAgain = useCallback(() => {
    if (status === 'error') {
      retry()
      return
    }
    setRead((current) => ({ ...current, reading: loading }))
    setIsTrying(true)
    // Its count then starts the reading.
    void checkHealthStatus().finally(() => setIsTrying(false))
  }, [checkHealthStatus, retry, status])

  const view = ((): ConnectedDataView => {
    if (status !== 'ready') return { kind: status }
    if (!canCalculateScore(healthConsent)) return { kind: 'healthOff' }
    if (healthStatus === null) return { kind: isTrying ? 'loading' : 'error' }
    if (healthStatus === undefined || healthLink === null) return { kind: 'loading' }
    if (healthLink === 'unsupported') return { kind: 'unsupported' }
    if (healthLink === 'connected') return reading
    return healthStatus.state === 'notInstalled' ? { kind: 'notInstalled' } : { kind: 'notConnected', wasConnected: answers.healthConnection === 'connected' }
  })()

  return { view, tryAgain }
}
