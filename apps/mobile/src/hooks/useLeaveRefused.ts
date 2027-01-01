import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef } from 'react'
import { notSavedToast } from '../notSavedToast'
import type { LeaveInFront } from './useLeaveInFront'

type Leave = LeaveInFront['leave']

export type LeaveRefused = {
  leave: Leave
  // Closes the page with the toast.
  leaveRefused: (refusedAs: HealthSaveRefusal, go: () => void) => void
  // The toast alone, for a page that is closing by itself.
  tellOnClose: (refusedAs: HealthSaveRefusal) => void
  isClosed: () => boolean
}

/**
 * For a page that closes when the health agreement refused its save. The toast starts when the page closes (design README 7.1),
 * which can be later: `leave` waits while another page is on top. A page that is closed already shows it at once. Only one for
 * each page: several answers can be refused before it has closed.
 */
export const useLeaveRefused = (leaveInFront: Leave): LeaveRefused => {
  const isClosed = useRef(false)
  const isTold = useRef(false)
  // `toasts`: how many there were when it was refused.
  const waiting = useRef<{ refusedAs: HealthSaveRefusal; toasts: number } | null>(null)
  const closed = useCallback(() => {
    isClosed.current = true
    // The page on top can have said it meanwhile, when its own save was refused too: once is enough.
    if (waiting.current?.toasts === notSavedToast.count()) notSavedToast.show(waiting.current.refusedAs)
    waiting.current = null
  }, [])
  const tellOnClose = useCallback((refusedAs: HealthSaveRefusal) => {
    if (isTold.current) return
    isTold.current = true
    if (isClosed.current) notSavedToast.show(refusedAs)
    else waiting.current = { refusedAs, toasts: notSavedToast.count() }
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
      tellOnClose(refusedAs)
      if (!isClosed.current) leave(go)
    },
    [leave, tellOnClose],
  )
  return { leave, leaveRefused, tellOnClose, isClosed: useCallback(() => isClosed.current, []) }
}
