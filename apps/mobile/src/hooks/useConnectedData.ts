import { toLocalDateKey } from '@tothe100/platform-health'
import { useCallback, useEffect, useState } from 'react'
import { readConnectedData, withKnownOff, type ConnectedRow } from '../connectedData'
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
 * erase, or when the delete protection moved: they show what was deleted. An item that is off now says so at once.
 */
export const useConnectedData = (): ConnectedData => {
  const { status, answers, healthConsent, healthLink, healthStatus, healthCheckCount, answersHealthEraseCount, checkHealthStatus, services, retry } = useOnboarding()
  const [read, setRead] = useState<{ reading: Reading; eraseCount: number | undefined; healthImportSince?: string | null }>({ reading: loading, eraseCount: answersHealthEraseCount })
  const reading = read.eraseCount === answersHealthEraseCount ? read.reading : loading
  const [isTrying, setIsTrying] = useState(false)
  const isHealthOn = canCalculateScore(healthConsent)
  const permission = isHealthOn && healthLink === 'connected' ? healthStatus : undefined

  useEffect(() => {
    let healthImportSince: string | null = null
    const setReading = (next: Reading) => setRead({ reading: next, eraseCount: answersHealthEraseCount, healthImportSince })
    if (!permission) {
      setReading(loading)
      return undefined
    }
    let isActive = true
    const now = services.now()
    // Health information turned off, or the page closed: a read that waits for the delete protection doesn't start.
    const adapter = services.healthReader(() => isActive)
    const onFloor = (since: string | null) => {
      if (!isActive) return
      healthImportSince = since
      setRead((current) => (current.reading.kind === 'ready' && current.healthImportSince !== since ? { ...current, reading: loading } : current))
    }
    readConnectedData({ adapter, permission, now, readFloor: services.healthImportFloor, onFloor }).then(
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
    if (!isHealthOn) return { kind: 'healthOff' }
    if (healthStatus === null) return { kind: isTrying ? 'loading' : 'error' }
    if (healthStatus === undefined || healthLink === null) return { kind: 'loading' }
    if (healthLink === 'unsupported') return { kind: 'unsupported' }
    if (healthLink === 'connected') return reading.kind === 'ready' ? { ...reading, rows: withKnownOff(reading.rows, services.healthAdapter.platform, healthStatus) } : reading
    return healthStatus.state === 'notInstalled' ? { kind: 'notInstalled' } : { kind: 'notConnected', wasConnected: answers.healthConnection === 'connected' }
  })()

  return { view, tryAgain }
}
