// Test helper only: nothing in the app imports this file.
import { createExtrasEveryDaySetting } from './extrasEveryDay'

/** The app's own "Show Extras every day" over a store in memory. `isBroken`: nothing can be saved. */
export const createMemoryExtras = (stored: Record<string, string> = {}) => {
  const items = new Map(Object.entries(stored))
  const storage = { isBroken: false }
  const setting = createExtrasEveryDaySetting({
    store: {
      getItem: async (key) => items.get(key) ?? null,
      setItem: async (key, value) => {
        if (storage.isBroken) throw new Error('keychain')
        items.set(key, value)
      },
    },
    readNow: (key) => items.get(key) ?? null,
  })
  return { setting, items, storage }
}
