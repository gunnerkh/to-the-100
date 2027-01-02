import { checkInDayFor } from '@tothe100/core-scoring'
import { readHealthCoverageReport, type HealthCoverageReport } from '@tothe100/platform-health'
import { useEffect, useRef, type MutableRefObject } from 'react'
import { AppState } from 'react-native'
import type { WorkoutsRead } from '../healthWorkouts'
import { useOptionalAppLock } from './useAppLock'
import type { OnboardingServices } from './useOnboarding'

type HealthOnReturnOptions = {
  services: OnboardingServices
  // Consent, and a health connection.
  mayReadHealth: boolean
  // The current day's load is on screen.
  isLoaded: boolean
  // How many full loads have started. Each one reads Health itself; an erase starts one too.
  loadsStarted: MutableRefObject<number>
  // Goes up when the phone's health permission was checked (useHealthAccess does it on each return).
  healthCheckCount: number
  today: string
  onRead: (report: HealthCoverageReport) => void
  // On its own, so steps and sleep never wait for it.
  onWorkoutsRead: (read: WorkoutsRead | null) => void
  // Reads the health app's weight too, once per return.
  readWeight: () => void
}

type Return = { loadsStarted: number; healthCheckCount: number }

/**
 * Reads Apple Health or Health Connect again each time the app comes back from the background (RF-190), so the steps
 * walked since are in today's score. Only the Health report is replaced: no loading state, and the answers are not
 * touched. A Face ID prompt or Control Center only makes the app inactive, which is not a return.
 *
 * It waits for the permission check of that return, because a changed permission starts a full load, and for app lock to
 * open. A full load started since the return (a new day, a changed permission) has read Health already.
 */
export const useHealthOnReturn = (options: HealthOnReturnOptions) => {
  const { mayReadHealth, isLoaded, healthCheckCount } = options
  const latest = useRef(options)
  latest.current = options
  const lock = useOptionalAppLock()?.snapshot
  const isUnlocked = !lock || lock.setting === 'off' || (lock.setting === 'on' && !lock.isLocked)
  const isAway = useRef(AppState.currentState === 'background')
  // The return that Health has not been read for yet.
  const unread = useRef<Return | null>(null)
  const lastRead = useRef(0)

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'background') isAway.current = true
      if (appState !== 'active' || !isAway.current) return
      isAway.current = false
      unread.current = { loadsStarted: latest.current.loadsStarted.current, healthCheckCount: latest.current.healthCheckCount }
    })
    return () => {
      subscription.remove()
      // Drops a read still running.
      lastRead.current += 1
    }
  }, [])

  useEffect(() => {
    const returned = unread.current
    if (!returned || !mayReadHealth || !isLoaded || !isUnlocked || isAway.current) return
    if (healthCheckCount === returned.healthCheckCount) return
    unread.current = null
    const { loadsStarted, services, today } = latest.current
    if (loadsStarted.current !== returned.loadsStarted) return
    const now = services.now()
    // The day has just changed: its own load is about to start.
    if (checkInDayFor(now) !== today) return
    latest.current.readWeight()
    const read = (lastRead.current += 1)
    const isCurrent = () => read === lastRead.current && loadsStarted.current === returned.loadsStarted
    readHealthCoverageReport(services.healthAdapter, { timeZone: services.timeZone, now }).then(
      (report) => {
        if (isCurrent()) latest.current.onRead(report)
      },
      // The report on screen stays. Not logged: the error can carry health details.
      () => undefined,
    )
    services.readWorkouts?.(now).then(
      (workouts) => {
        if (isCurrent()) latest.current.onWorkoutsRead(workouts)
      },
      // The ones from before stay.
      () => undefined,
    )
  }, [mayReadHealth, isLoaded, isUnlocked, healthCheckCount])
}
