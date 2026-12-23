export type StartNeedHelp = {
  /** A Need help link came before this phone has said whose information it holds: no screen exists to open it on. */
  ask: () => void
  /** Whether a link asked, once. */
  take: () => boolean
  /** Called after each `ask`. Followed only until the app's screens are there. Returns an unsubscribe. */
  onAsk: (listener: () => void) => () => void
  /** The app is on screen, but its own screens are not there yet. */
  isBeforeStart: () => boolean
}

/** Need help asked for by a link before the first answer (RF-135): it opens inside the account gate's cover, at once. */
export const createStartNeedHelp = (): StartNeedHelp => {
  let isAsked = false
  const listeners = new Set<() => void>()
  return {
    ask: () => {
      isAsked = true
      listeners.forEach((listener) => listener())
    },
    take: () => {
      const wasAsked = isAsked
      isAsked = false
      return wasAsked
    },
    isBeforeStart: () => listeners.size > 0,
    onAsk: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** Module level: Expo Router asks `+native-intent` outside React. */
export const appStartNeedHelp = createStartNeedHelp()
