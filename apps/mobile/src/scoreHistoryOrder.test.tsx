import { act } from '@testing-library/react-native'
import { addDays } from './checkInAnswers'
import {
  db,
  hold,
  latest,
  purposeOn,
  rowFromPhoneB,
  rowOf,
  scoresOf,
  setUp,
  setUpScoreHistoryTests,
  settle,
  start,
  today,
  yesterday,
  type App,
} from './scoreHistoryOnePhoneTestHarness'

// Scores are written in passes that wait for each other. What changes while one waits or writes must still count.

setUpScoreHistoryTests()

const twoDaysAgo = addDays(today, -2)
const answer = (day: string, mood: number) => act(async () => void (await latest!.answer(day, { mood })))

// Holds the next call of a store function until released.
const holdNext = (app: App, name: 'noteAnswers' | 'saveShown' | 'save') => {
  const store = scoresOf(app)
  const { held, release } = hold(store[name] as (...args: unknown[]) => Promise<unknown>)
  const spy = jest.spyOn(store, name).mockImplementationOnce(held as never)
  return { release, spy }
}

it('a past day answered again while it is written is written again, also when the next pass fails', async () => {
  await setUp()
  await rowFromPhoneB(twoDaysAgo)
  const app = await start()
  const { release, spy } = holdNext(app, 'save')
  await answer(twoDaysAgo, 1)
  await settle()
  expect(spy).toHaveBeenCalledTimes(1)
  await answer(twoDaysAgo, 5)
  spy.mockRejectedValueOnce(new Error('disk full'))
  release()
  await settle()
  expect(spy).toHaveBeenCalledTimes(2)
  const first = await rowOf(twoDaysAgo)
  // Any later score.
  await answer(today, 4)
  await settle()
  expect(spy.mock.calls.map(([day]) => day)).toEqual([twoDaysAgo, twoDaysAgo, twoDaysAgo])
  expect((await rowOf(twoDaysAgo)).pillarFractions.mood).toBeGreaterThan(first.pillarFractions.mood!)
})

it('the first full download ends while a pass waits: that pass writes no past day before its answers are read', async () => {
  await setUp()
  await rowFromPhoneB(yesterday)
  const before = await rowOf(yesterday)
  let isDone = false
  let tell = () => undefined as void
  const stores = {
    hasFinishedFirstPull: async () => isDone,
    onFirstPullFinished: (listener: () => void) => {
      tell = listener
      return () => undefined
    },
  }
  const app = await start({ stores })
  const pass = holdNext(app, 'saveShown')
  await answer(today, 4)
  await settle()
  expect(pass.spy).toHaveBeenCalledTimes(1)
  await answer(today, 5)
  await purposeOn('2026-11-20', [3, 3])(db)
  const weeklyRead = hold(app.weekly.load)
  app.weekly.load = weeklyRead.held
  await act(async () => {
    isDone = true
    tell()
  })
  pass.release()
  await settle()
  expect(await rowOf(yesterday)).toEqual(before)
  weeklyRead.release()
  await settle()
  expect((await rowOf(yesterday)).pillarFractions.purpose).toBeCloseTo(2 / 3)
})

it('an answer given during a pass is stored before that pass reads the check-ins', async () => {
  await setUp()
  await rowFromPhoneB(yesterday)
  let noted = { release: () => undefined as void }
  const app = await start({ prepare: (next) => void (noted = holdNext(next, 'noteAnswers')) })
  const save = jest.spyOn(scoresOf(app), 'save')
  const stored = hold(app.checkIns.saveAnswers)
  jest.spyOn(app.checkIns, 'saveAnswers').mockImplementationOnce(stored.held)
  await act(async () => void latest!.answer(yesterday, { mood: 1 }))
  noted.release()
  await settle()
  expect(save).not.toHaveBeenCalled()
  stored.release()
  await settle()
  // The first write already has the new answer: mood 1 is the lowest.
  const scores = save.mock.calls.map(([, result]) => result.score)
  expect(scores.length).toBeGreaterThan(0)
  expect(new Set(scores).size).toBe(1)
})

it('the app closes during a pass: older weights are not cleared after it', async () => {
  await setUp()
  const readLatestWeight = jest.fn(async () => ({ isChanged: false, goneDays: [] }))
  let shown = { release: () => undefined as void }
  await start({ services: { readLatestWeight }, prepare: (next) => void (shown = holdNext(next, 'saveShown')) })
  const readsBefore = readLatestWeight.mock.calls.length
  expect(readsBefore).toBe(1)
  // Starts again on the same phone; the first start's pass ends only now.
  const next = jest.fn(async () => ({ isChanged: false, goneDays: [] }))
  await start({ services: { readLatestWeight: next } })
  shown.release()
  await settle()
  expect(readLatestWeight).toHaveBeenCalledTimes(readsBefore)
  expect(next).toHaveBeenLastCalledWith(expect.objectContaining({ arePastDaysSaved: true }))
})
