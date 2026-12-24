import { NavigationContext } from 'expo-router/react-navigation'
import { useContext, useEffect, useRef } from 'react'
import { AccessibilityInfo, Platform } from 'react-native'

/**
 * One time that something went wrong. A new one each time, so that the same words are read again; read once, on
 * whichever page shows it first.
 */
export type Notice = { wasRead: boolean }

export const newNotice = (): Notice => ({ wasRead: false })

// For one message about several kinds of failure: the one that still has to be read, if any.
export const unreadNotice = (...notices: (Notice | null)[]): Notice | null =>
  notices.find((notice) => notice && !notice.wasRead) ?? notices.find((notice) => notice !== null) ?? null

export type ReadOnShowOptions = {
  // Without one the text is read each time it comes on the screen.
  notice?: Notice | null
  // The screen says it another way.
  isSilent?: boolean
}

/**
 * Reads a short message when it comes on the screen (RF-186): iPhone has no live regions, which do this on Android. The
 * focus stays where it is, so the person can try again at once. A page under another one waits until it is in front.
 */
export const useReadOnShow = (text: string | null, { notice = null, isSilent = false }: ReadOnShowOptions = {}): void => {
  const navigation = useRef(useContext(NavigationContext))
  useEffect(() => {
    if (Platform.OS !== 'ios' || text === null) return undefined
    const read = () => {
      if (notice?.wasRead) return
      if (notice) notice.wasRead = true
      if (!isSilent) AccessibilityInfo.announceForAccessibility(text)
    }
    if (!navigation.current || navigation.current.isFocused()) {
      read()
      return undefined
    }
    // Also a page that is just opening: it counts as in front only after its first effects.
    const stopWaiting = navigation.current.addListener('focus', () => {
      stopWaiting()
      read()
    })
    return stopWaiting
  }, [text, notice, isSilent])
}
