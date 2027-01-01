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
const holdNext = {
  noteAnswers: (app: App) => {
    const store = scoresOf(app)
    const { held, release } = hold(store.noteAnswers)
    return { release, spy: jest.spyOn(store, 'noteAnswers').mockImplementationOnce(held) }
  },
  saveShown: (app: App) => {
    const store = scoresOf(app)
    const { held, release } = hold(store.saveShown)
    return { release, spy: jest.spyOn(store, 'saveShown').mockImplementationOnce(held) }
  },
  save: (app: App) => {
    const store = scoresOf(app)
    const { held, release } = hold(store.save)
    return { release, spy: jest.spyOn(store, 'save').mockImplementationOnce(held) }
  },
}

it('a past day answered again while it is written is written again, also when the next pass fails', async () => {
  await setUp()
  await rowFromPhoneB(twoDaysAgo)
  const app = await start()
  const { release, spy } = holdNext.save(app)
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
  const pass = holdNext.saveShown(app)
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
  const app = await start({ prepare: (next) => void (noted = holdNext.noteAnswers(next)) })
  const save = jest.spyOn(scoresOf(app), 'save')
  const stored = hold(app.checkIns.saveAnswers)
  jest.spyOn(app.checkIns, 'saveAnswers').mockImplementationOnce(stored.held)
  await act(async () => void latest!.answer(yesterday, { mood: 1 }))
  noted.release()
  await settle()
  expect(save).not.toHaveBeenCalled()
  stored.release()
  await settle()
  // Every write, the first one too, has the new answer: without it the fraction is 0.5.
  const moods = save.mock.calls.map(([, result]) => result.pillars.find(({ id }) => id === 'mood')?.fraction)
  expect(new Set(moods)).toEqual(new Set([0.48]))
})

it('the app closes during a pass: older weights are not cleared after it', async () => {
  await setUp()
  const readLatestWeight = jest.fn(async () => ({ isChanged: false, goneDays: [] }))
  let shown = { release: () => undefined as void }
  await start({ services: { readLatestWeight }, prepare: (next) => void (shown = holdNext.saveShown(next)) })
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
