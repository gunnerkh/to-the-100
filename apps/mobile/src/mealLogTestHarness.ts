// Test helper only: nothing in the app imports this file.
import type { FoodDayRecord } from '@tothe100/platform-storage'
import type { MealLogStore } from './mealLogStore'

export type MemoryMealLogStore = MealLogStore & {
  records: FoodDayRecord[]
  // Stores a food day as a pull from another phone would, and tells the listeners.
  pullFromOtherPhone: (record: FoodDayRecord) => void
}

export const createMemoryMealLogStore = (): MemoryMealLogStore => {
  const listeners = new Set<() => void>()
  const store: MemoryMealLogStore = {
    records: [],
    pullFromOtherPhone: (record) => {
      store.records = [...store.records.filter((current) => current.day !== record.day), record]
      listeners.forEach((listener) => listener())
    },
    onExternalChange: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    loadDays: async (fromDay, toDay) => store.records.filter((record) => record.day >= fromDay && record.day <= toDay),
    addLog: async (day, log) => {
      const current = store.records.find((record) => record.day === day)
      const next: FoodDayRecord = {
        id: current?.id ?? `f-${day}`,
        day,
        goodGroups: [...new Set([...(current?.goodGroups ?? []), ...log.goodGroups])],
        limitGroups: [...new Set([...(current?.limitGroups ?? []), ...log.limitGroups])],
        source: log.source,
        alcoholGrams: (current?.alcoholGrams ?? 0) + log.alcoholGrams,
        logCount: (current?.logCount ?? 0) + 1,
        loggedOnOtherPhone: current?.loggedOnOtherPhone ?? false,
        updatedAt: 't',
      }
      store.records = [...store.records.filter((record) => record.day !== day), next]
      return next
    },
  }
  return store
}
