import { extrasEveryDayKey, type WipeMarkerStore } from './sync/localDataWipe'

// Only this turns it on. A value this build doesn't know reads as off.
const on = 'on'

/** The stored setting, for the export. */
export const readExtrasEveryDay = async (store: Pick<WipeMarkerStore, 'getItem'>): Promise<boolean> => (await store.getItem(extrasEveryDayKey)) === on

export type ExtrasEveryDaySetting = {
  isOn: () => boolean
  /** Saves first, then changes. Rejects when it could not be saved: nothing changes then. */
  turn: (isOn: boolean) => Promise<void>
  /** For every return to the app: reads the setting when it could not be read. */
  refresh: () => Promise<void>
  /** A wipe removed the key: off again. */
  forget: () => void
  onChange: (listener: () => void) => () => void
}

export type ExtrasEveryDayDependencies = {
  store: Pick<WipeMarkerStore, 'getItem' | 'setItem'>
  /** Reads without waiting, so the first check-in already has the right rows. May throw. */
  readNow: (key: string) => string | null
}

/** "Show Extras every day", kept on this phone like the units (unitChoice.ts): off at first, never sent to the account. */
export const createExtrasEveryDaySetting = ({ store, readNow }: ExtrasEveryDayDependencies): ExtrasEveryDaySetting => {
  const listeners = new Set<() => void>()
  let isOn = false
  // False while secure storage could not be read.
  let isKnown = false
  try {
    isOn = readNow(extrasEveryDayKey) === on
    isKnown = true
  } catch {
    // Off meanwhile; `refresh` reads it again.
  }
  // One write at a time, so the last choice is the one that stays.
  let lastWrite: Promise<void> = Promise.resolve()

  const apply = (next: boolean) => {
    isKnown = true
    if (next === isOn) return
    isOn = next
    listeners.forEach((listener) => listener())
  }

  return {
    isOn: () => isOn,
    turn: (next) => {
      const work = lastWrite.then(async () => {
        await store.setItem(extrasEveryDayKey, next ? on : 'off')
        apply(next)
      })
      lastWrite = work.catch(() => undefined)
      return work
    },
    refresh: async () => {
      if (isKnown) return
      try {
        const stored = await readExtrasEveryDay(store)
        // A choice made meanwhile wins.
        if (!isKnown) apply(stored)
      } catch {
        // Still not readable: the next return to the app tries again.
      }
    },
    forget: () => apply(false),
    onChange: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
