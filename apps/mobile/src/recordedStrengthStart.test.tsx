import type { Workout } from '@tothe100/platform-health'
import { createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { firstStrengthWeekEnd } from './healthWorkouts'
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
const fitnessOn = async (day: string, workouts: readonly Workout[], agreedOn = setupDay) => {
  await start({ day, services: { readWorkouts: async () => ({ ...workoutsReadOn(day, workouts), agreedOn }) } })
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

it('the later of the two days, and none while one of them or the review day is not known', () => {
  const reviewDays = historyFromSetup('sun')
  expect(firstStrengthWeekEnd({ setupDay, agreedOn: '2026-12-01', reviewDays })).toBe(firstReview)
  expect(firstStrengthWeekEnd({ setupDay: '2026-12-01', agreedOn: setupDay, reviewDays })).toBe(firstReview)
  expect(firstStrengthWeekEnd({ setupDay: null, agreedOn: setupDay, reviewDays })).toBeNull()
  expect(firstStrengthWeekEnd({ setupDay, agreedOn: null, reviewDays })).toBeNull()
  expect(firstStrengthWeekEnd({ setupDay, agreedOn: setupDay, reviewDays: null })).toBeNull()
})
