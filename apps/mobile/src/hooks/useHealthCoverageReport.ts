import { readHealthCoverageReport } from '@tothe100/platform-health'
import type { HealthAdapter, HealthCoverageReport } from '@tothe100/platform-health'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

export type HealthReportState =
  | { status: 'loading' }
  | { status: 'ready'; report: HealthCoverageReport }
  | { status: 'error' }

// Reads once on mount and again whenever the app returns to the foreground, so access granted in the
// system settings shows up without a restart (device test sheet, case T3). No background reads.
export const useHealthCoverageReport = (adapter: HealthAdapter, timeZone: string) => {
  const [state, setState] = useState<HealthReportState>({ status: 'loading' })
  const isMounted = useRef(true)

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      const report = await readHealthCoverageReport(adapter, { timeZone })
      if (isMounted.current) setState({ status: 'ready', report })
    } catch {
      // The error itself is not logged: it can carry health record details.
      if (isMounted.current) setState({ status: 'error' })
    }
  }, [adapter, timeZone])

  const requestAccess = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      await adapter.requestPermissions()
    } catch {
      if (isMounted.current) setState({ status: 'error' })
      return
    }
    await load()
  }, [adapter, load])

  useEffect(() => {
    isMounted.current = true
    void load()
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void load()
    })
    return () => {
      isMounted.current = false
      subscription.remove()
    }
  }, [load])

  return { state, reload: load, requestAccess }
}
