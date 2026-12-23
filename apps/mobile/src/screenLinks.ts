import { canOpenLink, needHelpPath } from './routeGate'

export type ScreenLinks = {
  /** A wipe began. Until the app has reset, the screens in memory still show the deleted person's information (RF-140). */
  startWipe: () => void
  /** The app has reset. A failed wipe never gets here: it stays blocked until Try again works or the app restarts. */
  finishWipe: () => void
  /** Whether a wipe began and the app has not reset yet: a reminder tap is dropped. */
  isWiping: () => boolean
  /** The open screens are closing: a screen opened now would close with them. */
  startClosing: () => void
  /** The app is mounted again. Answers the path to open now, or null. */
  finishClosing: () => string | null
  /**
   * Whether the link was taken. Need help always opens, after the wait while screens close. Any other link is dropped
   * from the start of a wipe and during the wait, and does not open later.
   */
  take: (path: string) => boolean
}

/** Links and reminder taps from the start of a wipe (RF-140), and while the open screens close (RF-126, RF-137). */
export const createScreenLinks = (): ScreenLinks => {
  let isWiping = false
  let isClosing = false
  let waitingPath: string | null = null
  return {
    startWipe: () => {
      isWiping = true
    },
    finishWipe: () => {
      isWiping = false
    },
    isWiping: () => isWiping,
    startClosing: () => {
      isClosing = true
    },
    finishClosing: () => {
      const path = waitingPath
      isClosing = false
      waitingPath = null
      return path
    },
    take: (path) => {
      const isNeedHelp = canOpenLink(path, false)
      if (!isClosing) return isWiping && !isNeedHelp
      if (isNeedHelp) waitingPath = needHelpPath
      return true
    },
  }
}

/** Module level: Expo Router asks `+native-intent` outside React. */
export const appScreenLinks = createScreenLinks()
