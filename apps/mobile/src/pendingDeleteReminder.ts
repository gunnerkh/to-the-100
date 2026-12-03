// The still-pending delete reminder (architecture 5.4.2 section 6; other-screens 3): when the start or foreground
// check says the account still exists and the delete didn't run (`stillPending`), "Delete my account" opens by itself
// at the unknown state, at most once per check-in day, in the app only (never a notification). The start check runs
// inside `openAppDatabase` before any screen exists, so it leaves the result here for the root layout to take.

/** The foreground check runs at most this often (architecture 5.4.2 section 6). */
export const foregroundCheckIntervalMs = 10 * 60 * 1000

/** The delete screen owns the flow while it is open: no check and no reminder over it. */
export const deleteAccountPathname = '/delete-account'

export type PendingDeleteReminder = {
  /** A check found `stillPending`. */
  markStillPending: () => void
  /** True once per mark. */
  takeStillPending: () => boolean
  /** Called on each mark. Returns an unsubscribe. */
  subscribe: (listener: () => void) => () => void
  /** True when a foreground check may run now; counts it as run. Never on the delete screen, at most once per interval. */
  shouldCheckOnForeground: (nowMs: number, pathname: string) => boolean
}

export const createPendingDeleteReminder = (): PendingDeleteReminder => {
  let isStillPending = false
  let lastForegroundCheckAt: number | null = null
  const listeners = new Set<() => void>()
  return {
    markStillPending: () => {
      isStillPending = true
      listeners.forEach((listener) => listener())
    },
    takeStillPending: () => {
      const was = isStillPending
      isStillPending = false
      return was
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    shouldCheckOnForeground: (nowMs, pathname) => {
      if (pathname === deleteAccountPathname) return false
      if (lastForegroundCheckAt !== null && nowMs - lastForegroundCheckAt < foregroundCheckIntervalMs) return false
      lastForegroundCheckAt = nowMs
      return true
    },
  }
}

/** The app's one reminder state (module level: the start check runs before the root layout mounts). */
export const appPendingDeleteReminder = createPendingDeleteReminder()

// "Keep my account" goes back to Me → Privacy and data, which shows the toast `keptToast` once (other-screens 3).
let isKeptToastRequested = false

export const requestKeptToast = (): void => {
  isKeptToastRequested = true
}

/** True once per request: Me reads it each time it comes back into view. */
export const takeKeptToastRequest = (): boolean => {
  const was = isKeptToastRequested
  isKeptToastRequested = false
  return was
}
