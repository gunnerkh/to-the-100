import { NavigationContext } from 'expo-router/react-navigation'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { focusOn, type FocusRef } from '../../accessibilityFocus'

// How long after the return a late read of the readings may still move the focus.
const lateReadMs = 2000

/**
 * Back from the page of a reading: the screen reader's focus goes to the first of the targets given at the tap that is still
 * there. Once more when `shown` changes right after the return, because the readings can be read again only then.
 */
export const useReadingReturn = (shown: string): ((targets: readonly FocusRef[]) => void) => {
  // Undefined in a test without navigation: nothing can be on top there.
  const navigation = useContext(NavigationContext)
  // Null: no reading was opened from here.
  const openedTargets = useRef<readonly FocusRef[] | null>(null)
  const forgetting = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [returns, setReturns] = useState(0)

  useEffect(() => {
    const unsubscribe = navigation?.addListener('focus', () => {
      if (!openedTargets.current) return
      setReturns((count) => count + 1)
      clearTimeout(forgetting.current)
      forgetting.current = setTimeout(() => void (openedTargets.current = null), lateReadMs)
    })
    return () => {
      clearTimeout(forgetting.current)
      unsubscribe?.()
    }
  }, [navigation])

  useEffect(() => {
    if (returns === 0 || !navigation?.isFocused()) return undefined
    const target = openedTargets.current?.find(({ current }) => current)
    if (!target) return undefined
    const frame = focusOn(target)
    return () => cancelAnimationFrame(frame)
  }, [navigation, returns, shown])

  return useCallback((targets) => {
    // The return before this one must not forget these.
    clearTimeout(forgetting.current)
    openedTargets.current = targets
  }, [])
}
