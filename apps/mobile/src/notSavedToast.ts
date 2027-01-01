import type { HealthSaveRefusal } from '@tothe100/platform-storage'

type Listener = () => void

let current: HealthSaveRefusal | null = null
// Goes up with every `show`, so the same text again is a new toast: read out again, with its full time.
let count = 0
const listeners = new Set<Listener>()
const notify = () => listeners.forEach((listener) => listener())

/** For a page that closes after a refused save (design README 7.1). Called together with the closing: its time starts then. */
export const notSavedToast = {
  show: (refusedAs: HealthSaveRefusal) => {
    current = refusedAs
    count += 1
    notify()
  },
  dismiss: () => {
    current = null
    notify()
  },
  current: () => current,
  count: () => count,
  subscribe: (listener: Listener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
