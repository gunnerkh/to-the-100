import { act } from '@testing-library/react-native'
import { addDays } from './checkInAnswers'
import { storeHealthDecision } from './healthConsentTestHarness'
import {
  at,
  changeAnswers,
  db,
  deleted,
  latest,
  list,
  phone,
  reviewDay,
  rowOf,
  scoresOf,
  settle,
  setUp,
  setUpScoreHistoryTests,
  start,
  today,
  withHealth,
  yesterday,
  type App,
} from './scoreHistoryOnePhoneTestHarness'

// RF-250: the health agreement stops counting while the score writer runs. Only the database knows it, as when another
// phone's "no" has just been downloaded. Nothing is written then, and all of it is done after a "yes".

jest.mock('expo-secure-store', () => ({}))
setUpScoreHistoryTests()

const say = (granted: boolean, hour: number) => storeHealthDecision(db, { granted, recordedAt: new Date(at(today).getTime() + hour * 3_600_000).toISOString() })

/** Another phone's answer arrives just before the writer's next call of `name`. */
const sayBefore = (granted: boolean, name: 'noteAnswers' | 'save' | 'saveShown') => (app: App) => {
  const store = scoresOf(app)
  const { noteAnswers, save, saveShown } = store
  const answer = () => say(granted, granted ? 2 : 1)
  if (name === 'noteAnswers') jest.spyOn(store, name).mockImplementationOnce(async (...args) => answer().then(() => noteAnswers(...args)))
  if (name === 'save') jest.spyOn(store, name).mockImplementationOnce(async (...args) => answer().then(() => save(...args)))
  if (name === 'saveShown') jest.spyOn(store, name).mockImplementationOnce(async (...args) => answer().then(() => saveShown(...args)))
}
const sayNoBefore = (name: Parameters<typeof sayBefore>[1]) => sayBefore(false, name)
const scoresNow = async () => [(await rowOf(reviewDay)).score, (await rowOf(yesterday)).score, (await rowOf(today)).score]

// Stored scores for the review day up to today, with 6,000 steps a day.
const withScores = async () => {
  await setUp({ answers: withHealth })
  for (const day of [reviewDay, addDays(reviewDay, 1), yesterday, today]) await start({ day })
  return scoresNow()
}

it.each(['noteAnswers', 'save', 'saveShown'] as const)('refused at `%s`: the deletion stays on the list, and the scores follow it after a "yes"', async (name) => {
  const before = await withScores()
  await deleted('weightDeleted', reviewDay)
  await changeAnswers({ profile: { ...withHealth.profile!, weightKg: null } })
  await start({ prepare: sayNoBefore(name) })
  expect(await list()).toEqual([`weightDeleted ${reviewDay}`])
  // Refused only at the end, the past days are written already.
  const refused = await scoresNow()
  if (name === 'saveShown') expect(refused[2]).toBe(before[2])
  else expect(refused).toEqual(before)

  await say(true, 2)
  await start()
  expect(await list()).toEqual([])
  const after = await scoresNow()
  expect(after.every((score, index) => score !== before[index])).toBe(true)
})

it.each(['noteAnswers', 'save'] as const)('past days refused at `%s`, and a "yes" before today is saved: the deletion still waits for the past days', async (name) => {
  const before = await withScores()
  await deleted('weightDeleted', reviewDay)
  await changeAnswers({ profile: { ...withHealth.profile!, weightKg: null } })
  await start({
    prepare: (app) => {
      sayBefore(false, name)(app)
      sayBefore(true, 'saveShown')(app)
    },
  })
  expect(await list()).toEqual([`weightDeleted ${reviewDay}`])
  const [review, , now] = await scoresNow()
  expect([review, now === before[2]]).toEqual([before[0], false])

  await start()
  expect(await list()).toEqual([])
  expect((await rowOf(reviewDay)).score).not.toBe(before[0])
})

it('an answer for a past day waits for the "yes", also while the app stays open', async () => {
  await withScores()
  await start()
  const before = await rowOf(yesterday)
  await say(false, 1)
  await act(async () => latest!.answer(yesterday, { mood: 5 }))
  await settle()
  expect(await rowOf(yesterday)).toEqual(before)

  await say(true, 2)
  await act(async () => latest!.answer(today, { mood: 4 }))
  await settle()
  expect((await rowOf(yesterday)).pillarFractions.mood).toBeGreaterThan(before.pillarFractions.mood ?? 1)
})

it('older weights stay until the past days are written', async () => {
  await withScores()
  const readLatestWeight = jest.fn(async () => ({ isChanged: false, goneDays: [] }))
  await start({ prepare: sayNoBefore('saveShown'), services: { readLatestWeight } })
  expect(readLatestWeight).not.toHaveBeenCalledWith(expect.objectContaining({ arePastDaysSaved: true }))
  await say(true, 2)
  phone.steps = 9000
  await start({ services: { readLatestWeight } })
  expect(readLatestWeight).toHaveBeenCalledWith(expect.objectContaining({ arePastDaysSaved: true }))
})
