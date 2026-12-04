import { useEffect, useState, type RefObject } from 'react'
import { AccessibilityInfo, findNodeHandle, type ViewInstance } from 'react-native'

/**
 * Screen-reader focus that may wait for a read, for at most `maxWaitMs` (need-help.md 3.1, "Read once, never switch
 * under a thumb"; T14 (e)). The screen is drawn at once; only focus waits. `waitFor` is taken from the first render:
 * null focuses `ref` straight away; otherwise focus moves there when the read settles (either way) or `maxWaitMs`
 * passes, whichever comes first. Returns true while focus is held, so the screen can keep a screen reader from reading
 * it out before then.
 */
export const useHeldFocus = (ref: RefObject<ViewInstance | null>, waitFor: (() => Promise<unknown>) | null, maxWaitMs: number): boolean => {
  const [firstWait] = useState(() => waitFor)
  const [isHeld, setIsHeld] = useState(firstWait !== null)

  useEffect(() => {
    if (firstWait === null) return undefined
    let isActive = true
    const release = () => {
      if (isActive) setIsHeld(false)
    }
    const timer = setTimeout(release, maxWaitMs)
    firstWait().then(release, release)
    return () => {
      isActive = false
      clearTimeout(timer)
    }
  }, [firstWait, maxWaitMs])

  useEffect(() => {
    if (isHeld) return
    const node = ref.current ? findNodeHandle(ref.current) : null
    if (node) AccessibilityInfo.setAccessibilityFocus(node)
  }, [isHeld, ref])

  return isHeld
}
