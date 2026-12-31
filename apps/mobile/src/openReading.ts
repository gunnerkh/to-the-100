// The page of a blood pressure from the health app that waits for an answer (health-numbers 7.1, architecture 5.3.7). While it
// is open, a newer one read on this phone must not replace it: the import passes `current()` as `openReadingId` and runs once
// more when the page closes. Nothing imports yet (2b, step E).
export type OpenReading = {
  opened: (id: string) => void
  closed: (id: string) => void
  current: () => string | undefined
  // Returns an unsubscribe function.
  onClosed: (listener: () => void) => () => void
}

export const createOpenReading = (): OpenReading => {
  const listeners = new Set<() => void>()
  let openId: string | undefined
  return {
    opened: (id) => {
      openId = id
    },
    // Another page can have opened before this one was taken away.
    closed: (id) => {
      if (openId !== id) return
      openId = undefined
      listeners.forEach((listener) => listener())
    },
    current: () => openId,
    onClosed: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const appOpenReading = createOpenReading()
