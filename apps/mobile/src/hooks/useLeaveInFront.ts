import { NavigationContext } from 'expo-router/react-navigation'
import { useCallback, useContext, useEffect, useRef } from 'react'
import { useLeaveOnce } from './useLeaveOnce'

export type LeaveInFront = {
  // Leaves at most once (`useLeaveOnce`), and only while this screen is in front; otherwise as soon as it is again.
  leave: (go: () => void) => void
  // For a tap that puts another screen on top: from the tap on, this one is not in front.
  openOnTop: (open: () => void) => void
  isInFront: () => boolean
}

/**
 * For a screen that leaves by itself, after a save or when its day is over. "Back" and "replace" act on the screen on
 * top, so without this it would close Need help, the self-harm sheet or a reminder's check-in, and stay itself.
 */
export const useLeaveInFront = (): LeaveInFront => {
  const leaveOnce = useLeaveOnce()
  // Undefined in a test without navigation: nothing can be on top there.
  const navigation = useContext(NavigationContext)
  // The router opens a screen a moment after the tap, and a save can end in between.
  const isOpening = useRef(false)
  const waiting = useRef<(() => void) | null>(null)

  const isInFront = useCallback(() => !navigation || (navigation.isFocused() && !isOpening.current), [navigation])
  const leave = useCallback(
    (go: () => void) => {
      if (isInFront()) leaveOnce(go)
      else waiting.current ??= go
    },
    [isInFront, leaveOnce],
  )
  useEffect(
    () =>
      navigation?.addListener('focus', () => {
        isOpening.current = false
        const go = waiting.current
        waiting.current = null
        // Not inside the event: there the router still counts the screen that closes, so `canGoBack` is true with nothing
        // under this one, and "Back" would do nothing.
        if (go) void Promise.resolve().then(() => leave(go))
      }),
    [leave, navigation],
  )

  const openOnTop = useCallback((open: () => void) => {
    isOpening.current = true
    open()
  }, [])
  return { leave, openOnTop, isInFront }
}
