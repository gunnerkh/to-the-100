import { NavigationContext } from 'expo-router/react-navigation'
import { useContext, useEffect, useRef } from 'react'
import { focusOn, type FocusRef } from '../accessibilityFocus'

/**
 * For a question that is gone once it has an answer, given here or on another phone: screen-reader focus then goes to the
 * title. Never while another screen is on top: focus would leave it.
 */
export const useTitleFocusAfterAnswer = (isAsked: boolean, isAnswered: boolean, title: FocusRef): void => {
  // Undefined in a test without navigation: nothing can be on top there.
  const navigation = useContext(NavigationContext)
  const wasAsked = useRef(false)

  useEffect(() => {
    if (isAsked) wasAsked.current = true
    if (isAsked || !isAnswered || !wasAsked.current) return undefined
    wasAsked.current = false
    if (navigation && !navigation.isFocused()) return undefined
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [isAsked, isAnswered, navigation, title])
}
