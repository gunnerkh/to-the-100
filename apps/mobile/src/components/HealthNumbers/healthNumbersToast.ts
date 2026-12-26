import type { TranslationKey } from '@tothe100/core-i18n'

type Listener = () => void

// The entry screen closes as it saves, so its toast ("Reading saved.", design 4.8) is shown by a host above every
// screen (HealthNumbersToastHost in the root layout), as the quit plan's. Holds a translation key only: never a value,
// a unit or a test type (design rule 8).
let current: TranslationKey | null = null
// Distance from the bottom edge, while a screen with a button there is open. null: the toast's own.
let bottom: number | null = null
const listeners = new Set<Listener>()

const notify = () => listeners.forEach((listener) => listener())

export const healthNumbersToast = {
  show: (key: TranslationKey) => {
    current = key
    notify()
  },
  dismiss: () => {
    current = null
    notify()
  },
  current: () => current,
  setBottom: (distance: number | null) => {
    bottom = distance
    notify()
  },
  bottom: () => bottom,
  subscribe: (listener: Listener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
