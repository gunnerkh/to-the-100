import { act, waitFor } from '@testing-library/react-native'
import type { Workout } from '@tothe100/platform-health'
import { createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { createChangeSignal } from './changeSignal'
import { strengthDaysFrom, strengthWeeksFrom, type HealthAgreementDays } from './healthWorkouts'
import { emptyBaseline, type OnboardingAnswers } from './onboardingAnswers'
import { historyFromSetup } from './reviewDays'
import { db, latest, options, setUp, setUpScoreHistoryTests, start, withHealth } from './scoreHistoryOnePhoneTestHarness'
import { recordedWorkout, workoutsReadOn } from './workoutsTestHarness'

// Strength recorded before setup doesn't count (Dr. Fatima's ruling of 2 January 2027, section 5; scoring spec 6.4). The
// review day is Sunday; setup is finished on Wednesday 6 January 2027 unless a test says otherwise.

setUpScoreHistoryTests()

const setupDay = '2027-01-06'
const firstReview = '2027-01-10'
// One strength day in each review week that ends on these days.
const strengthInWeeks = (...ends: string[]) => ends.map((end) => recordedWorkout(addDays(end, -2), 'strength', 30))
const weeksBefore = ['2026-12-13', '2026-12-20', '2026-12-27', '2027-01-03']

type Setup = { strengthDays: OnboardingAnswers['baseline']['strengthDays']; setupOn?: string }
const finishSetup = async ({ strengthDays, setupOn = setupDay }: Setup) => {
  await setUp({ answers: { ...withHealth, baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays } } })
  await db.run('UPDATE onboarding_state SET completed_at = ?', [new Date(`${setupOn}T10:00:00`).toISOString()])
}
const fitnessOn = async (day: string, workouts: readonly Workout[], firstYes = setupDay, pauses: HealthAgreementDays['pauses'] = []) => {
  await start({ day, services: { readWorkouts: async () => ({ ...workoutsReadOn(day, workouts), agreement: { firstYes, pauses } }) } })
  if (latest?.score.status !== 'ready') throw new Error('no score')
  return latest.score.result.pillars.find(({ id }) => id === 'fitness')?.fraction ?? null
}
const answerWeek = (end: string, strengthDays: number) => createWeeklyAnswersRepository(db).saveAnswers(addDays(end, -6), { strengthDays }, options)

it('on the setup day: recorded in each of the 4 weeks before, and not measured', async () => {
  await finishSetup({ strengthDays: '1' })
  expect(await fitnessOn(setupDay, strengthInWeeks(...weeksBefore))).toBeNull()
})

it('on the first review day: measured from 2 weeks, the answer from setup and that week', async () => {
  await finishSetup({ strengthDays: '1' })
  // The workout is from Friday 8 January.
  expect(await fitnessOn(firstReview, strengthInWeeks(...weeksBefore, firstReview))).toBe(0.5)
  await answerWeek(firstReview, 0)
  expect(await fitnessOn(firstReview, strengthInWeeks(...weeksBefore, firstReview))).toBe(0.25)
})

it('the days of that week before setup count too', async () => {
  await finishSetup({ strengthDays: '1' })
  expect(await fitnessOn(firstReview, [recordedWorkout('2027-01-04', 'strength', 30)])).toBe(0.5)
})

it('"Not sure" in setup: a recording does not fill it in', async () => {
  await finishSetup({ strengthDays: 'notSure' })
  expect(await fitnessOn(firstReview, strengthInWeeks(...weeksBefore, firstReview))).toBeNull()
})

it('a week with a row, but without an answer about strength, is not filled in either', async () => {
  await finishSetup({ strengthDays: 'notSure' })
  await createWeeklyAnswersRepository(db).saveAnswers(addDays('2027-01-03', -6), { sittingHours: 6 }, options)
  expect(await fitnessOn(firstReview, strengthInWeeks('2027-01-03', firstReview))).toBeNull()
})

it('setup on a Saturday: the week that ends the next day does not count', async () => {
  await finishSetup({ strengthDays: '1', setupOn: '2027-01-02' })
  expect(await fitnessOn('2027-01-03', strengthInWeeks('2027-01-03'), '2027-01-02')).toBeNull()
})

it('a first "yes" to the health agreement after setup: from that day', async () => {
  await finishSetup({ strengthDays: 'notSure', setupOn: '2026-12-09' })
  const workouts = strengthInWeeks(...weeksBefore, firstReview, '2027-01-17')
  expect(await fitnessOn(firstReview, workouts)).toBeNull()
  expect(await fitnessOn('2027-01-17', workouts)).toBe(0.5)
})

it('a watch connected later: the weeks since the first review day count at once', async () => {
  await finishSetup({ strengthDays: 'notSure' })
  expect(await fitnessOn('2027-01-24', strengthInWeeks(...weeksBefore, firstReview, '2027-01-17'))).toBe(0.5)
})

describe('health information was turned off for a time', () => {
  // "No" on Monday 1 February, "yes" on Wednesday 24 February. The 4 weeks before: 31 January, 7, 14 and 21 February.
  const pauses = [{ from: '2027-02-01', until: '2027-02-24' }]
  const workouts = strengthInWeeks('2027-01-31', '2027-02-07', '2027-02-14', '2027-02-21', '2027-02-28')
  const on = (day: string) => fitnessOn(day, workouts, '2026-12-01', pauses)

  it('the weeks with a review day in between do not count from recordings, the own answer does', async () => {
    await finishSetup({ strengthDays: 'notSure', setupOn: '2026-12-01' })
    // Only the week that ends on 28 February: one is too few. (A phone can't read the one of 31 January any more by now.)
    expect(await on('2027-02-28')).toBeNull()
    await answerWeek('2027-02-14', 0)
    expect(await on('2027-02-28')).toBe(0.25)
  })

  it('a week with a row, but without an answer about strength, stays out too', async () => {
    await finishSetup({ strengthDays: 'notSure', setupOn: '2026-12-01' })
    await createWeeklyAnswersRepository(db).saveAnswers(addDays('2027-02-21', -6), { sittingHours: 6 }, options)
    expect(await on('2027-02-28')).toBeNull()
  })
})

it('answers that arrive from another phone while the app is open count at once', async () => {
  await finishSetup({ strengthDays: 'notSure', setupOn: '2026-12-01' })
  const day = '2027-02-28'
  const changes = createChangeSignal()
  let agreement: HealthAgreementDays = { firstYes: '2026-12-01', pauses: [] }
  const readWorkouts = jest.fn(async () => ({ ...workoutsReadOn(day, strengthInWeeks('2027-02-14', '2027-02-21', day)), agreement: { firstYes: '2026-12-01', pauses: [] } }))
  await start({ day, services: { readWorkouts, healthAgreementDays: { read: async () => agreement, onChange: changes.subscribe } } })
  const fitness = () => (latest?.score.status === 'ready' ? (latest.score.result.pillars.find(({ id }) => id === 'fitness')?.fraction ?? null) : 'no score')
  expect(fitness()).toBe(0.5)
  agreement = { firstYes: '2026-12-01', pauses: [{ from: '2027-02-01', until: '2027-02-24' }] }
  await act(async () => changes.notify())
  await waitFor(() => expect(fitness()).toBeNull())
  expect(readWorkouts).toHaveBeenCalledTimes(1)
})

describe('which weeks may count', () => {
  const reviewDays = historyFromSetup('sun')
  const sundays = ['2027-01-31', '2027-02-07', '2027-02-14', '2027-02-21', '2027-02-28', '2027-03-07']
  const weeksWith = (pauses: HealthAgreementDays['pauses']) => sundays.filter(strengthWeeksFrom({ setupDay, agreement: { firstYes: setupDay, pauses }, reviewDays }) ?? (() => false))
  const startsOn = (start: string | null, firstYes: string | null, history: typeof reviewDays | null = reviewDays) =>
    ['2026-12-06', '2027-01-03', firstReview].filter(strengthWeeksFrom({ setupDay: start, agreement: firstYes === null ? null : { firstYes, pauses: [] }, reviewDays: history }) ?? (() => false))

  it('after a pause the count goes on, and does not start again', () => {
    expect(weeksWith([{ from: '2027-02-01', until: '2027-02-24' }])).toEqual(['2027-01-31', '2027-02-28', '2027-03-07'])
  })

  it('several pauses, and one that is still going', () => {
    expect(weeksWith([{ from: '2027-02-06', until: '2027-02-08' }, { from: '2027-02-20', until: null }])).toEqual(['2027-01-31', '2027-02-14'])
  })

  it('on a review day itself: a "no" takes its week out, a "yes" brings it in', () => {
    expect(weeksWith([{ from: '2027-02-07', until: '2027-02-14' }])).toEqual(['2027-01-31', '2027-02-14', '2027-02-21', '2027-02-28', '2027-03-07'])
  })

  it('a pause between two review days takes nothing out', () => {
    expect(weeksWith([{ from: '2027-02-08', until: '2027-02-13' }])).toEqual(sundays)
  })

  it('from the later of setup and the first "yes", and none while one of them or the review day is not known', () => {
    expect(startsOn(setupDay, '2026-12-01')).toEqual([firstReview])
    expect(startsOn('2026-12-01', setupDay)).toEqual([firstReview])
    expect(startsOn(null, setupDay)).toEqual([])
    expect(startsOn(setupDay, null)).toEqual([])
    expect(startsOn(setupDay, setupDay, null)).toEqual([])
  })
})

describe('the same rule for the days saved on the phone', () => {
  const reviewDays = historyFromSetup('sun')
  const agreement = { firstYes: setupDay, pauses: [{ from: '2027-02-01', until: '2027-02-24' }] }
  const daysFrom = (first: string, count: number) => Array.from({ length: count }, (_, index) => addDays(first, index))

  it('all 7 days of a week that may count, and none of the others', () => {
    const mayCount = strengthDaysFrom({ setupDay, agreement, reviewDays })!
    expect(daysFrom('2026-12-28', 63).filter((day) => mayCount(day))).toEqual([...daysFrom('2027-01-04', 28), ...daysFrom('2027-02-22', 7)])
  })

  it('a day in two weeks, after a change of the review day: one that may count is enough', () => {
    // From Sunday to Saturday: the week that ends on 13 February has 7 February too.
    const changed = [...reviewDays, { fromDay: '2027-02-11', day: 'sat' as const }]
    const mayCount = strengthDaysFrom({ setupDay, agreement: { firstYes: setupDay, pauses: [{ from: '2027-02-06', until: '2027-02-09' }] }, reviewDays: changed })!
    expect(daysFrom('2027-02-01', 8).filter((day) => mayCount(day))).toEqual(daysFrom('2027-02-07', 2))
  })

  it('null while setup, the agreement or the review day is not known: nothing may be saved then', () => {
    expect(strengthDaysFrom({ setupDay: null, agreement, reviewDays })).toBeNull()
    expect(strengthDaysFrom({ setupDay, agreement: null, reviewDays })).toBeNull()
    expect(strengthDaysFrom({ setupDay, agreement, reviewDays: null })).toBeNull()
  })
})
