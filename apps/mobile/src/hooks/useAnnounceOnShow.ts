import { useEffect, type RefObject } from 'react'
import { AccessibilityInfo, findNodeHandle, Platform, type ViewInstance } from 'react-native'

// A state title that replaces the screen's content (other-screens 3, "Working and end states"): it gets focus and is
// announced once each time `shownAt` changes. iOS announces the text; Android relies on the container's polite live
// region, as the other end states do. A new `shownAt` with the same text announces again, so a screen-reader user
// hears that a retry ended in the same state (the live region alone stays silent when nothing changed).
export const useAnnounceOnShow = (ref: RefObject<ViewInstance | null>, text: string | null, shownAt: unknown): void => {
  useEffect(() => {
    if (text === null) return
    const node = ref.current ? findNodeHandle(ref.current) : null
    if (node) AccessibilityInfo.setAccessibilityFocus(node)
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [ref, text, shownAt])
}
