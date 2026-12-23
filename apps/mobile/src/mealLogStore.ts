import type { FoodDayLog, FoodDayRecord, FoodDayRepository } from '@tothe100/platform-storage'

// The confirmed AI meal results (`food_days`). The repository queues each confirmed log for sync (the day's groups
// and source only; grams and the log count stay on the phone); `onSaved` asks sync for a pass.
export type MealLogStore = {
  loadDays: (fromDay: string, toDay: string) => Promise<FoodDayRecord[]>
  addLog: (day: string, log: FoodDayLog) => Promise<FoodDayRecord>
  // This phone's health erase count now (RF-165).
  readHealthEraseCount?: () => Promise<number>
  // Sync wrote food days from another phone. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
}

export type MealLogStoreDependencies = {
  now: () => Date
  newId: () => string
  // This install's sync device id.
  deviceId?: string | null
  onSaved?: () => void
  onExternalChange?: MealLogStore['onExternalChange']
  readHealthEraseCount?: MealLogStore['readHealthEraseCount']
}

export const createMealLogStore = (repository: FoodDayRepository, { now, newId, deviceId, onSaved, onExternalChange, readHealthEraseCount }: MealLogStoreDependencies): MealLogStore => ({
  loadDays: (fromDay, toDay) => repository.listDays(fromDay, toDay),
  addLog: async (day, log) => {
    const saved = await repository.addLog(day, log, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
    return saved
  },
  onExternalChange,
  readHealthEraseCount,
})
