import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef } from 'react'
import { notSavedToast } from '../notSavedToast'
import type { LeaveInFront } from './useLeaveInFront'

type Leave = LeaveInFront['leave']

/**
 * For a page that closes when the health agreement refused its save. The toast starts when the page closes (design README 7.1),
 * which can be later: `leave` waits while another page is on top. A page that is closed already shows it at once.
 */
export const useLeaveRefused = (leaveInFront: Leave): { leave: Leave; leaveRefused: (refusedAs: HealthSaveRefusal, go: () => void) => void } => {
  const isClosed = useRef(false)
  const waiting = useRef<HealthSaveRefusal | null>(null)
  const closed = useCallback(() => {
    isClosed.current = true
    if (waiting.current) notSavedToast.show(waiting.current)
    waiting.current = null
  }, [])
  // Also when it goes together with the page on top, or with Android's Back.
  useEffect(() => {
    isClosed.current = false
    return closed
  }, [closed])

  const leave = useCallback<Leave>(
    (go) =>
      leaveInFront(() => {
        closed()
        go()
      }),
    [closed, leaveInFront],
  )
  const leaveRefused = useCallback(
    (refusedAs: HealthSaveRefusal, go: () => void) => {
      if (isClosed.current) {
        notSavedToast.show(refusedAs)
        return
      }
      waiting.current = refusedAs
      leave(go)
    },
    [leave],
  )
  return { leave, leaveRefused }
}
