// Test helper only: nothing in the app imports this file.
import { unitsForRegion } from './measureUnits'
import { createUnitSetting, type UnitSetting } from './unitChoice'

export type MemoryUnits = { setting: UnitSetting; items: Map<string, string>; storage: { isBroken: boolean } }

/** The app's own unit setting over a store in memory. `isBroken`: nothing can be saved. */
export const createMemoryUnits = (region: string | null = 'GB', stored: Record<string, string> = {}): MemoryUnits => {
  const items = new Map(Object.entries(stored))
  const storage = { isBroken: false }
  const setting = createUnitSetting({
    store: {
      getItem: async (key) => items.get(key) ?? null,
      setItem: async (key, value) => {
        if (storage.isBroken) throw new Error('keychain')
        items.set(key, value)
      },
    },
    readNow: (key) => items.get(key) ?? null,
    regionUnits: () => unitsForRegion(region),
  })
  return { setting, items, storage }
}
