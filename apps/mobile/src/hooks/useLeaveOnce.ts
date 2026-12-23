import { useCallback, useEffect, useRef } from 'react'

/**
 * Leaves a screen at most once. ✕ and Back work while an answer is being saved; without this, the save that finishes
 * afterwards would go back a second time, or move the app on from a screen the person has left. Nothing leaves after the
 * screen is gone either (a swipe, Android Back).
 */
export const useLeaveOnce = (): ((go: () => void) => void) => {
  const isLeft = useRef(false)
  useEffect(() => {
    isLeft.current = false
    return () => {
      isLeft.current = true
    }
  }, [])
  return useCallback((go) => {
    if (isLeft.current) return
    isLeft.current = true
    go()
  }, [])
}
