import { checkInRecord, createMemoryCheckInStore, fillsIn } from './checkInTestHarness'
import { createMemoryMealLogStore } from './mealLogTestHarness'

// The memory store must count as the repository does (`saveLogIn`), or screen tests would pass on a wrong number.

const day = '2026-12-01'
const logsOn = async (drinks: number | null, drinksFromLog: true | undefined, ...logged: number[]) => {
  const checkIns = createMemoryCheckInStore(drinks === null ? [] : [checkInRecord(day, { drinks, drinksFromLog })])
  const meals = fillsIn(createMemoryMealLogStore(), checkIns)
  for (const count of logged) await meals.addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: count * 10, source: 'photo' }, { fillsDrinks: true })
  return checkIns.records.find((record) => record.day === day)?.drinks
}

it.each<[string, number | null, true | undefined, number[], number]>([
  ["5 from another phone's log and one drink here", 5, true, [1], 6],
  ['and a second one', 5, true, [1, 1], 7],
  ['no number yet', null, undefined, [1, 2], 3],
  ['at most 50', 49, true, [3], 50],
  ['a number the person gave stays', 5, undefined, [1], 5],
])('%s', async (_name, drinks, isFromLog, logged, expected) => {
  expect(await logsOn(drinks, isFromLog, ...logged)).toBe(expected)
})
