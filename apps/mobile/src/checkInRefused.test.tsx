import { act, render, waitFor } from '@testing-library/react-native'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useMealLogs, type CheckInContextValue, type MealLogContextValue } from './hooks'
import type { SnapItem } from './snapItems'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-250, the hooks behind the check-in and "Looks right": the health agreement stops counting between the tap and the save.
// Only the stores know of it. Mood, food, sleep, Extras and "Done" are still saved, on this phone only.

const today = '2026-12-02'
const now = new Date(2026, 11, 2, 14, 0)

const food: SnapItem = { id: 'salad', section: 'food', name: 'Salad', goodGroups: ['vegetables'], limitGroups: [], drink: null, activity: null, people: null, notSure: false, notSureReason: null, removed: false }
const drinkOf = (kind: 'beer' | 'water'): SnapItem => ({ ...food, id: kind, section: 'drink', name: kind, goodGroups: [], drink: { kind, count: 1, volumeMl: 330, strengthPercent: null } })
const beer = drinkOf('beer')

const setUp = async () => {
  const harness = await setUpWeeklyReview({ now, onboarding: { alcohol: 'yes' } })
  const mounted: { checkIn?: CheckInContextValue; mealLogs?: MealLogContextValue | null } = {}
  const app = {
    get checkIn() {
      if (!mounted.checkIn) throw new Error('The check-in is not mounted yet')
      return mounted.checkIn
    },
    get mealLogs() {
      return mounted.mealLogs ?? null
    },
  }
  const Probe = () => {
    mounted.checkIn = useCheckIn()
    mounted.mealLogs = useMealLogs()
    return null
  }
  await render(
    <harness.Providers>
      <Probe />
    </harness.Providers>,
  )
  await waitFor(() => expect(app.mealLogs?.status).toBe('ready'))
  const outcomeOf = async (save: () => Promise<unknown>) => {
    let outcome: unknown
    await act(async () => {
      outcome = await save().catch((error: unknown) => healthSaveRefusalOf(error) ?? 'no reason')
    })
    return outcome
  }
  const refuse = () => void (harness.checkInStore.refusesAs = 'healthOff')
  return { ...harness, app, outcomeOf, refuse }
}

it('alcohol and smoke-free reject with the reason, without a notice; the others are saved', async () => {
  const { app, checkInStore, outcomeOf, refuse } = await setUp()
  await outcomeOf(() => app.checkIn.answer(today, { drinks: 1 }))
  refuse()
  expect(await outcomeOf(() => app.checkIn.answer(today, { drinks: 3 }))).toBe('healthOff')
  expect(await outcomeOf(() => app.checkIn.answer(today, { smokeFree: true }))).toBe('healthOff')
  expect(app.checkIn.answersFor(today)).toMatchObject({ drinks: 1, smokeFree: null })
  expect(app.checkIn.saveErrorNotice).toBeNull()
  expect(await outcomeOf(() => app.checkIn.answer(today, { mood: 4 }))).toBe(true)
  expect(await outcomeOf(() => app.checkIn.answer(today, { drinks: null }))).toBe(true)
  expect(checkInStore.records).toMatchObject([{ day: today, mood: 4, drinks: null, smokeFree: null }])
})

it('another failure is false, with the notice', async () => {
  const { app, checkInStore, outcomeOf } = await setUp()
  checkInStore.failNextWrite = true
  expect(await outcomeOf(() => app.checkIn.answer(today, { drinks: 3 }))).toBe(false)
  expect(app.checkIn.saveErrorNotice).not.toBeNull()
})

it('the refused answer is gone before the page hears of it, so "Done" doesn\'t count it', async () => {
  const { app, checkInStore, outcomeOf, refuse } = await setUp()
  refuse()
  const plan = app.checkIn.planNow()
  const done = await outcomeOf(async () => {
    await app.checkIn.answer(today, { drinks: 3 }).catch(() => undefined)
    return app.checkIn.finish(plan)
  })
  expect(done).toBe(false)
  expect(checkInStore.records).toEqual([])
})

it('an answer that fails is gone before the page hears of it too', async () => {
  const { app, checkInStore, outcomeOf } = await setUp()
  const plan = app.checkIn.planNow()
  checkInStore.failNextWrite = true
  const outcomes = await outcomeOf(async () => [await app.checkIn.answer(today, { drinks: 3 }), await app.checkIn.finish(plan)])
  expect(outcomes).toEqual([false, false])
  expect(checkInStore.records).toEqual([])
})

it('the agreement stops right after a meal with a beer was logged: the food answer is saved, and the drinks answer left out without a word', async () => {
  const { app, checkInStore, mealLogStore, outcomeOf } = await setUp()
  const { addLog } = mealLogStore
  mealLogStore.addLog = async (...log) => {
    const saved = await addLog(...log)
    checkInStore.refusesAs = 'healthOff'
    return saved
  }
  expect(await outcomeOf(() => app.mealLogs!.confirm(today, [food, beer], 'photo', 'en'))).toBe(true)
  await waitFor(() => expect(checkInStore.records).toMatchObject([{ day: today, goodGroups: ['vegetables'], drinks: null }]))
  expect(app.checkIn.answersFor(today)).toMatchObject({ drinks: null })
  expect(app.checkIn.saveErrorNotice).toBeNull()
})

it('a meal with a beer is logged and its food answer fails: the notice stays, and the meal counts as saved', async () => {
  const { app, checkInStore, foodDays, outcomeOf } = await setUp()
  checkInStore.failNextWrite = true
  expect(await outcomeOf(() => app.mealLogs!.confirm(today, [food, beer], 'photo', 'en'))).toBe(true)
  await waitFor(() => expect(app.checkIn.saveErrorNotice).not.toBeNull())
  await act(async () => new Promise((resolve) => setTimeout(resolve, 40)))
  expect(app.checkIn.saveErrorNotice).not.toBeNull()
  expect(await foodDays.loadDay(today)).toMatchObject({ goodGroups: ['vegetables'] })
  expect(checkInStore.records).toEqual([])
})

it('a log with alcohol rejects with the reason and stores nothing, its food neither; one without alcohol is saved', async () => {
  const { app, db, checkInStore, foodDays, outcomeOf } = await setUp()
  await storeHealthDecision(db, { granted: false, recordedAt: now.toISOString() })
  expect(await outcomeOf(() => app.mealLogs!.confirm(today, [food, beer], 'photo', 'en'))).toBe('healthOff')
  expect(await foodDays.loadDay(today)).toBeNull()
  expect(checkInStore.records).toEqual([])
  expect(await outcomeOf(() => app.mealLogs!.confirm(today, [food, drinkOf('water')], 'photo', 'en'))).toBe(true)
  expect(await foodDays.loadDay(today)).toMatchObject({ goodGroups: ['vegetables'], alcoholGrams: 0 })
})

it('a 0% drink without the agreement: the meal is saved, and the alcohol question is left alone without a word', async () => {
  const { app, db, checkInStore, foodDays, outcomeOf, refuse } = await setUp()
  await storeHealthDecision(db, { granted: false, recordedAt: now.toISOString() })
  refuse()
  const zero: SnapItem = { ...beer, id: 'zero', name: '0% beer', drink: { kind: 'beer', count: 1, volumeMl: 0, strengthPercent: null } }
  expect(await outcomeOf(() => app.mealLogs!.confirm(today, [food, zero], 'photo', 'en'))).toBe(true)
  expect(await foodDays.loadDay(today)).toMatchObject({ goodGroups: ['vegetables'], alcoholGrams: 0 })
  await waitFor(() => expect(checkInStore.records).toMatchObject([{ goodGroups: ['vegetables'], drinks: null }]))
  expect(app.checkIn.saveErrorNotice).toBeNull()
})

it('a meal without alcohol on a day that has a logged beer already is saved, and the beer stays', async () => {
  const { app, db, foodDays, outcomeOf, refuse } = await setUp()
  await outcomeOf(() => app.mealLogs!.confirm(today, [beer], 'photo', 'en'))
  const grams = (await foodDays.loadDay(today))?.alcoholGrams
  await storeHealthDecision(db, { granted: false, recordedAt: now.toISOString() })
  refuse()
  expect(await outcomeOf(() => app.mealLogs!.confirm(today, [food], 'photo', 'en'))).toBe(true)
  expect(await foodDays.loadDay(today)).toMatchObject({ goodGroups: ['vegetables'], alcoholGrams: grams })
})

it('with the agreement a meal with a beer fills in both answers', async () => {
  const { app, checkInStore, outcomeOf } = await setUp()
  await outcomeOf(() => app.mealLogs!.confirm(today, [food, beer], 'photo', 'en'))
  await waitFor(() => expect(checkInStore.records).toMatchObject([{ goodGroups: ['vegetables'], drinks: 1 }]))
})
