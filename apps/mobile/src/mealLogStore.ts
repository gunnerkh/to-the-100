import type { CheckInRecord, FoodDayLog, FoodDayRecord, FoodDayRepository } from '@tothe100/platform-storage'
import type { DrinkDays, DrinkDaysAnswer } from './sync'

// The confirmed AI meal results (`food_days`). The repository queues each confirmed log for sync (the day's groups
// and source only; grams and the log count stay on the phone); `onSaved` asks sync for a pass.
export type MealLogStore = {
  loadDays: (fromDay: string, toDay: string) => Promise<FoodDayRecord[]>
  // Rejects with the reason (`healthSaveRefusalOf`) when it has alcohol above 0 g and the health agreement doesn't count.
  addLog: (day: string, log: FoodDayLog) => Promise<FoodDayRecord>
  // Whether this phone can know the last days' drinks (RF-267). Left out: it is the only phone.
  readDrinkDays?: () => Promise<DrinkDaysAnswer>
  // The check-ins as they are stored now, not as the screens last read them.
  loadCheckIns?: (fromDay: string, toDay: string) => Promise<readonly Pick<CheckInRecord, 'day' | 'drinks'>[]>
  // This phone's health erase count now (RF-165).
  readHealthEraseCount?: () => Promise<number>
  // Sync wrote food days from another phone, or `readDrinkDays` may answer differently now. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
}

export type MealLogStoreDependencies = {
  now: () => Date
  newId: () => string
  // This install's sync device id.
  deviceId?: string | null
  onSaved?: () => void
  onExternalChange: MealLogStore['onExternalChange']
  drinkDays: DrinkDays | undefined
  loadCheckIns: MealLogStore['loadCheckIns']
  readHealthEraseCount: MealLogStore['readHealthEraseCount']
}

export const createMealLogStore = (repository: FoodDayRepository, { now, newId, deviceId, onSaved, onExternalChange, drinkDays, loadCheckIns, readHealthEraseCount }: MealLogStoreDependencies): MealLogStore => ({
  loadDays: (fromDay, toDay) => repository.listDays(fromDay, toDay),
  addLog: async (day, log) => {
    const saved = await repository.addLog(day, log, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
    return saved
  },
  readDrinkDays: drinkDays?.read,
  loadCheckIns,
  onExternalChange: drinkDays
    ? (listener) => {
        const unsubscribes = [onExternalChange?.(listener), drinkDays.onChanged(listener)]
        return () => unsubscribes.forEach((unsubscribe) => unsubscribe?.())
      }
    : onExternalChange,
  readHealthEraseCount,
})
