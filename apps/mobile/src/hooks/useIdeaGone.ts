import { NavigationContext } from 'expo-router/react-navigation'
import { useCallback, useContext, useLayoutEffect, useRef } from 'react'

// A tap this soon after an idea went was meant for the one that was there.
const meantForOldIdeaMs = 1000

export type IdeaGoneOptions = {
  isShown: boolean
  isOffered: boolean
  // Only with another phone on the account (`ideaCanGo`): with one phone nothing goes by itself.
  canGo: boolean
  // Reads what took its place; focus stays. Not while another screen is on top.
  onGone?: () => void
}

/**
 * An idea on the screen that a finished sync rules out (RF-267): `onGone` then, once. Returns whether a tap now may still be
 * meant for it, so it must not save what took its place.
 */
export const useIdeaGone = ({ isShown, isOffered, canGo, onGone }: IdeaGoneOptions): (() => boolean) => {
  // Undefined in a test without navigation: nothing can be on top there.
  const navigation = useContext(NavigationContext)
  const wasShown = useRef(false)
  const goneAt = useRef<number | null>(null)
  const latest = useRef(onGone)
  useLayoutEffect(() => {
    latest.current = onGone
  })
  useLayoutEffect(() => {
    const hasGone = wasShown.current && !isOffered && canGo
    wasShown.current = isShown && isOffered
    if (!hasGone) return
    goneAt.current = Date.now()
    if (!navigation || navigation.isFocused()) latest.current?.()
  }, [isShown, isOffered, canGo, navigation])
  return useCallback(() => {
    const passed = goneAt.current === null ? null : Date.now() - goneAt.current
    // A clock that was set back doesn't keep the button closed.
    return passed !== null && passed >= 0 && passed < meantForOldIdeaMs
  }, [])
}
