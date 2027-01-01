import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import type { ScoringInput } from './types'
import {
  closePeopleAnswerFor,
  closePeopleValueFor,
  effectiveSocialDays,
  familyFriendsFromWeeks,
  fitnessFromWeeks,
  latestPeriodicValue,
  latestWeightKg,
  sittingTvFromWeeklyAnswers,
  strengthDaysForOnboardingAnswer,
  strengthDaysForWeek,
  withWeeklyReviewInputs,
  type WeeklyAnswerWeek,
} from './weeklyInputs'

const week = (ageDays: number, answers: Partial<WeeklyAnswerWeek> = {}): WeeklyAnswerWeek => ({
  ageDays,
  socialDays: null,
  callShare: null,
  strengthDays: null,
  sittingHours: null,
  tvHours: null,
  ...answers,
})

const base: ScoringInput = { ageYears: 60, sex: 'female', country: 'GB', wheelchair: false }

describe('sitting and TV (scoring spec 6.1)', () => {
  it('takes the latest answer of each half separately, within 21 days', () => {
    const weeks = [week(14, { sittingHours: 9, tvHours: 2 }), week(0, { sittingHours: 5 })]
    expect(sittingTvFromWeeklyAnswers(weeks)).toEqual({ sittingHoursPerDay: 5, tvHoursPerDay: 2 })
  })

  it('drops answers older than 21 days: unmeasured, never 0', () => {
    expect(sittingTvFromWeeklyAnswers([week(22, { sittingHours: 5, tvHours: 1 })])).toEqual({
      sittingHoursPerDay: null,
      tvHoursPerDay: null,
    })
  })

  it('treats a 0 answer as an answer', () => {
    expect(sittingTvFromWeeklyAnswers([week(0, { tvHours: 0 })]).tvHoursPerDay).toBe(0)
  })
})

describe('strength days (H2, H3)', () => {
  it('maps the onboarding answer 0, 1, 2+ to 0, 1, 2', () => {
    expect((['0', '1', '2+'] as const).map(strengthDaysForOnboardingAnswer)).toEqual([0, 1, 2])
  })

  it('the answer wins over logged days and workouts', () => {
    expect(strengthDaysForWeek(week(0, { strengthDays: 1, strengthLoggedDays: 3 }))).toBe(1)
  })

  it('logged days fill a skipped answer', () => {
    expect(strengthDaysForWeek(week(0, { strengthLoggedDays: 2 }))).toBe(2)
  })

  it('without an answer and without a recorded day: not answered, never 0', () => {
    expect(strengthDaysForWeek(week(0, { strengthLoggedDays: 0 }))).toBeNull()
  })

  it('averages the non-null weeks among the last 4 and counts them', () => {
    const weeks = [week(0, { strengthDays: 2 }), week(7), week(14, { strengthDays: 0 }), week(28, { strengthDays: 7 })]
    expect(fitnessFromWeeks(weeks)).toEqual({ strengthDaysPerWeek: 1, weeksAnswered: 2 })
  })

  it('is undefined without any answered week', () => {
    expect(fitnessFromWeeks([week(0), week(7)])).toBeUndefined()
  })
})

describe('social days (H1)', () => {
  it.each([
    [0, 4],
    [0.5, 3],
    [1, 2],
    [null, 3],
  ])('call share %s turns 4 days into %s effective days', (share, expected) => {
    expect(effectiveSocialDays(4, share)).toBe(expected)
  })

  it('0 days is 0 whatever the share', () => {
    expect(effectiveSocialDays(0, null)).toBe(0)
  })

  it('averages answered weeks only; a week with social days null is not an answered week', () => {
    const weeks = [week(0, { socialDays: 4, callShare: 0 }), week(7), week(14, { socialDays: 2, callShare: 0 })]
    expect(familyFriendsFromWeeks(weeks)).toEqual({ socialDaysAvg: 3, weeksAnswered: 2 })
  })
})

// After the review day moved from Monday to Saturday, 5 weeks can end within 28 days.
describe('the last 4 answered weeks, with a fifth one in the 28 days (scoring spec 5 and 6.7)', () => {
  const ages = [5, 12, 19, 26]

  it.each([
    ['only strength answered', { strengthDays: 2 }],
    ['only strength recorded', { strengthLoggedDays: 1 }],
    ['only sitting answered', { sittingHours: 6 }],
    ['saved without an answer', {}],
  ])('the newest week has %s: the 4 social answers still count', (_what, answers) => {
    const weeks = [week(0, answers), ...ages.map((age) => week(age, { socialDays: age === 26 ? 1 : 5, callShare: 0 }))]
    expect(familyFriendsFromWeeks(weeks)).toEqual({ socialDaysAvg: 4, weeksAnswered: 4 })
  })

  it('the newest week has only the social answer: the 4 strength answers still count', () => {
    const weeks = [week(0, { socialDays: 5 }), ...ages.map((age) => week(age, { strengthDays: age === 26 ? 6 : 2 }))]
    expect(fitnessFromWeeks(weeks)).toEqual({ strengthDaysPerWeek: 3, weeksAnswered: 4 })
  })

  it('all 5 answered: the oldest is left out', () => {
    const weeks = [0, ...ages].map((age) => week(age, { socialDays: age === 26 ? 0 : 4, callShare: 0, strengthDays: age === 26 ? 0 : 2 }))
    expect(familyFriendsFromWeeks(weeks)).toEqual({ socialDaysAvg: 4, weeksAnswered: 4 })
    expect(fitnessFromWeeks(weeks)).toEqual({ strengthDaysPerWeek: 2, weeksAnswered: 4 })
  })
})

describe('periodic answers (scoring spec 5)', () => {
  it('maps close-people bands to stored values and back', () => {
    expect((['0', '1-2', '3-5', '6+'] as const).map(closePeopleValueFor)).toEqual([0, 1, 3, 6])
    expect([0, 1, 2, 3, 5, 6, 9].map(closePeopleAnswerFor)).toEqual(['0', '1-2', '1-2', '3-5', '3-5', '6+', '6+'])
  })

  it('takes the latest valid answer of a type', () => {
    const answers = [
      { type: 'who5' as const, ageDays: 30, value: 12 },
      { type: 'who5' as const, ageDays: 2, value: 20 },
    ]
    expect(latestPeriodicValue(answers, 'who5')).toBe(20)
    expect(latestPeriodicValue([{ type: 'who5', ageDays: 61, value: 20 }], 'who5')).toBeNull()
  })

  it('weight: the newest date wins; on the same day the typed weight wins (H4)', () => {
    const typed = [{ type: 'weight' as const, ageDays: 3, value: 80 }]
    expect(latestWeightKg(typed, [{ ageDays: 1, kg: 78 }])).toBe(78)
    expect(latestWeightKg(typed, [{ ageDays: 3, kg: 78 }])).toBe(80)
    expect(latestWeightKg(typed, [{ ageDays: 5, kg: 78 }])).toBe(80)
    expect(latestWeightKg([{ type: 'weight', ageDays: 91, value: 80 }], [])).toBeNull()
  })
})

describe('withWeeklyReviewInputs', () => {
  it('changes nothing without answers', () => {
    expect(withWeeklyReviewInputs(base, { weeks: [], periodic: [], heightCm: 170 })).toEqual(base)
  })

  it('keeps no Body or close people from the input itself: without a date nothing counts (scoring spec 5)', () => {
    const undated = { ...base, body: { bmi: 24 }, familyFriends: { weeksAnswered: 0, closePeople: '3-5' as const } }
    const input = withWeeklyReviewInputs(undated, { weeks: [], periodic: [], heightCm: 170 })
    expect(input.body).toBeUndefined()
    expect(input.familyFriends).toBeUndefined()
    const withWaist = withWeeklyReviewInputs(undated, { weeks: [week(0, { socialDays: 5 })], periodic: [{ type: 'waist', ageDays: 0, value: 85 }], heightCm: 170 })
    expect(withWaist.body).toEqual({ waistToHeight: 0.5 })
    expect(withWaist.familyFriends?.closePeople).toBeUndefined()
  })

  it('adds every answer to the right component', () => {
    const input = withWeeklyReviewInputs(
      { ...base, activity: { stepDays: 7, avgDailySteps: 8000 }, familyFriends: { weeksAnswered: 0, closePeople: '1-2' } },
      {
        weeks: [week(0, { socialDays: 5, callShare: 0, strengthDays: 2, sittingHours: 5, tvHours: 2 }), week(7, { socialDays: 5, callShare: 0, strengthDays: 2 })],
        periodic: [
          { type: 'who5', ageDays: 0, value: 20 },
          { type: 'purpose', ageDays: 0, value: 3.5 },
          { type: 'closePeople', ageDays: 0, value: 6 },
          { type: 'groups', ageDays: 0, value: 1 },
          { type: 'waist', ageDays: 0, value: 85 },
          { type: 'weight', ageDays: 0, value: 68 },
        ],
        heightCm: 170,
      },
    )
    expect(input.activity).toEqual({ stepDays: 7, avgDailySteps: 8000, sittingHoursPerDay: 5, tvHoursPerDay: 2 })
    expect(input.fitness).toEqual({ strengthDaysPerWeek: 2, weeksAnswered: 2 })
    expect(input.familyFriends).toEqual({ weeksAnswered: 2, socialDaysAvg: 5, closePeople: '6+', inGroup: true })
    expect(input.mood).toEqual({ taps30d: 0, who5Raw: 20 })
    expect(input.purpose).toEqual({ avgAnswer: 3.5 })
    expect(input.body?.waistToHeight).toBe(0.5)
    expect(input.body?.bmi).toBeCloseTo(23.53, 2)

    const result = calculateScore(input)
    const pillar = (id: string) => result.pillars.find((entry) => entry.id === id)
    expect(pillar('fitness')?.measured).toBe(true)
    expect(pillar('purpose')?.measured).toBe(true)
    expect(pillar('mood')?.measured).toBe(true)
  })

  it('sitting and TV alone never measure Activity (steps are required)', () => {
    const input = withWeeklyReviewInputs(base, { weeks: [week(0, { sittingHours: 4 })], periodic: [], heightCm: null })
    expect(calculateScore(input).pillars.find((pillar) => pillar.id === 'activity')?.measured).toBe(false)
  })

  it('a waist without a height adds nothing', () => {
    const input = withWeeklyReviewInputs(base, { weeks: [], periodic: [{ type: 'waist', ageDays: 0, value: 85 }], heightCm: null })
    expect(input.body).toBeUndefined()
  })
})
