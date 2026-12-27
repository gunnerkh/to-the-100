import { NavigationContext } from 'expo-router/react-navigation'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { focusOn, type FocusRef } from '../accessibilityFocus'

/**
 * For a next step card or a link that can be gone when the person comes back from the screen it opened (nothing is left to
 * add, or to see): screen-reader focus then goes to the title. Returns `onOpen` for it.
 */
export const useTitleFocusWithoutStep = <Link>(hasStep: boolean, title: FocusRef, onOpen: (link: Link) => void): ((link: Link) => void) => {
  // Undefined in a test without navigation: nothing can be on top there.
  const navigation = useContext(NavigationContext)
  const hasOpened = useRef(false)
  const [returns, setReturns] = useState(0)

  useEffect(
    () =>
      navigation?.addListener('focus', () => {
        if (hasOpened.current) setReturns((count) => count + 1)
      }),
    [navigation],
  )

  // Never while the other screen is still on top: focus would leave it.
  useEffect(() => {
    if (hasStep || !hasOpened.current || !navigation?.isFocused()) return undefined
    hasOpened.current = false
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [hasStep, navigation, returns, title])

  return useCallback(
    (link: Link) => {
      hasOpened.current = true
      onOpen(link)
    },
    [onOpen],
  )
}
