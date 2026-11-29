import type { FoodDayLog, FoodDayRecord, FoodDayRepository } from '@tothe100/platform-storage'

// The confirmed AI meal results (`food_days`). Local only: nothing here talks to a server, and nothing is synced yet.
export type MealLogStore = {
  loadDays: (fromDay: string, toDay: string) => Promise<FoodDayRecord[]>
  addLog: (day: string, log: FoodDayLog) => Promise<FoodDayRecord>
}

export type MealLogStoreDependencies = {
  now: () => Date
  newId: () => string
}

export const createMealLogStore = (repository: FoodDayRepository, { now, newId }: MealLogStoreDependencies): MealLogStore => ({
  loadDays: (fromDay, toDay) => repository.listDays(fromDay, toDay),
  addLog: (day, log) => repository.addLog(day, log, { updatedAt: now().toISOString(), newId }),
})
