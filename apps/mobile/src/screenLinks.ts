import { canOpenLink, needHelpPath } from './routeGate'

export type ScreenLinks = {
  /** The open screens are closing: a screen opened now would close with them. */
  startClosing: () => void
  /** The app is mounted again. Answers the path to open now, or null. */
  finishClosing: () => string | null
  /** Whether the link was taken: Need help opens after the wait, any other link is dropped. */
  take: (path: string) => boolean
}

/** Links that arrive during the short wait in which the open screens close (RF-126, RF-137). */
export const createScreenLinks = (): ScreenLinks => {
  let isClosing = false
  let waitingPath: string | null = null
  return {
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
      if (!isClosing) return false
      if (canOpenLink(path, false)) waitingPath = needHelpPath
      return true
    },
  }
}

/** Module level: Expo Router asks `+native-intent` outside React. */
export const appScreenLinks = createScreenLinks()
