import { canOpenLink, needHelpPath } from './routeGate'

export type ScreenLinks = {
  /**
   * The person confirmed a deletion or sign-out and the wipe has not begun: a screen opened now would stay on top of its
   * result (RF-140). Returns the release, for when it ends without a wipe. A wipe that began keeps the block by itself.
   */
  block: () => () => void
  /** A wipe began. Until the app has reset, the screens in memory still show the deleted person's information (RF-140). */
  startWipe: () => void
  /** The app has reset. A failed wipe never gets here: it stays blocked until a later try works or the app restarts (RF-139). */
  finishWipe: () => void
  /** From a confirmed deletion or sign-out until it stops without a wipe, or the app has reset: a reminder tap is dropped. */
  isBlocked: () => boolean
  /** The open screens are closing: a screen opened now would close with them. */
  startClosing: () => void
  /** The app is mounted again. Answers the path to open now, or null. */
  finishClosing: () => string | null
  /**
   * Whether the link was taken. Need help always opens, after the wait while screens close. Any other link is dropped
   * while `isBlocked` and during the wait, and does not open later.
   */
  take: (path: string) => boolean
}

/** Links and reminder taps around a wipe (RF-140), and while the open screens close (RF-126, RF-137). */
export const createScreenLinks = (): ScreenLinks => {
  const confirmed = new Set<symbol>()
  let isWiping = false
  let isClosing = false
  let waitingPath: string | null = null
  const isBlocked = () => isWiping || confirmed.size > 0
  return {
    block: () => {
      const id = Symbol('confirmed')
      confirmed.add(id)
      return () => void confirmed.delete(id)
    },
    startWipe: () => {
      isWiping = true
    },
    finishWipe: () => {
      isWiping = false
    },
    isBlocked,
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
      if (!isClosing) return isBlocked() && !isNeedHelp
      if (isNeedHelp) waitingPath = needHelpPath
      return true
    },
  }
}

/** Module level: Expo Router asks `+native-intent` outside React. */
export const appScreenLinks = createScreenLinks()
