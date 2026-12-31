import { calculateFirstScore } from './firstScore'
import { calculateCheckInScore, checkInHistoryFor, checkInScoringInputFor } from './checkInScore'
import { addDays } from './checkInAnswers'
import { emptyAnswers, emptyBaseline, emptyProfile, type OnboardingAnswers } from './onboardingAnswers'
import { checkInDayEnd, scoreForDay, type DayScoringSources } from './scoreSnapshots'
import { expiredBetween, expiredDayFor, hasLowWeight, setupAnswerInputs, setupDayFor } from './setupAnswers'
import { weeklyScoringSources } from './weeklyReviewScore'

// RF-210 R1 (docs/architecture/rf210-answers-sync.md section 4; Dr. Fatima's step 1 rulings, 5.7 item 3).

const setupDay = '2026-01-10'
const answers: OnboardingAnswers = {
  ...emptyAnswers,
  profile: { ...emptyProfile, birthYear: 1970, sex: 'female', heightCm: 170, weightKg: 68 },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}
const sources: DayScoringSources = { answers, records: [], country: 'GB', health: null, weekly: null, quitPlan: null, tobaccoRow: null, readings: null, setupDay }
const areaOn = (day: string, id: string, change: Partial<DayScoringSources> = {}) =>
  scoreForDay(day, { ...sources, ...change }).pillars.find((pillar) => pillar.id === id)

const typed = (answerType: 'weight' | 'close_people' | 'waist', answeredOn: string, value: number) => ({
  id: `${answerType}-${answeredOn}`,
  answerType,
  answeredOn,
  value,
  itemAnswers: null,
  updatedAt: 't',
})

describe('setupDayFor', () => {
  it('is the check-in day setup finished: before 04:00 still the day before', () => {
    expect(setupDayFor(new Date(2026, 0, 11, 2, 0).toISOString(), '2026-02-01')).toBe('2026-01-10')
  })

  it('is the first check-in day when the time is not known, and null (never today) without one', () => {
    expect(setupDayFor(null, '2026-02-01')).toBe('2026-02-01')
    expect(setupDayFor('not a date', '2026-02-01')).toBe('2026-02-01')
    expect(setupDayFor(null, null)).toBeNull()
  })
})

describe('setup weight and close people in the score', () => {
  it('weight counts for 90 days, then Body is not measured, never 0 (scoring spec test 11)', () => {
    expect(areaOn(addDays(setupDay, 90), 'body')).toMatchObject({ measured: true })
    expect(areaOn(addDays(setupDay, 91), 'body')).toMatchObject({ measured: false, earned: 0, available: 0 })
  })

  it('close people count for 183 days, then drop out', () => {
    const closePeopleOn = (day: string) => areaOn(day, 'familyFriends')?.components.find((part) => part.id === 'closePeople')?.earned
    expect(closePeopleOn(addDays(setupDay, 183))).toBe(1.5)
    expect(closePeopleOn(addDays(setupDay, 184))).toBeNull()
  })

  it('without a setup day they do not count, instead of counting forever', () => {
    expect(setupAnswerInputs(answers, null, setupDay)).toEqual([])
    expect(areaOn(setupDay, 'body', { setupDay: null })?.measured).toBe(false)
  })

  it('a newer answer wins, on the same day too; an older one from another phone does not', () => {
    const bmiWith = (answeredOn: string) => {
      const day = addDays(setupDay, 5)
      const weekly = weeklyScoringSources({ weeks: [], periodic: [typed('weight', answeredOn, 80)] }, day, 170)
      return checkInScoringInputFor(answers, [], { now: checkInDayEnd(day), country: 'GB', dateKeys: checkInHistoryFor(day), setupDay, health: null, weekly }).body?.bmi
    }
    expect(bmiWith(setupDay)).toBeCloseTo(80 / 1.7 ** 2)
    expect(bmiWith(addDays(setupDay, 1))).toBeCloseTo(80 / 1.7 ** 2)
    expect(bmiWith(addDays(setupDay, -1))).toBeCloseTo(68 / 1.7 ** 2)
  })

  it('on the setup day the score is the first score, as before', () => {
    const now = new Date(2026, 0, 10, 15, 0)
    const context = { now, country: 'GB', health: null }
    expect(calculateCheckInScore(answers, [], { ...context, dateKeys: checkInHistoryFor(setupDay), setupDay })).toEqual(calculateFirstScore(answers, context))
  })
})

describe('hasLowWeight (compliance 6.3)', () => {
  const now = new Date(2026, 11, 26, 15, 0)
  const withWeight = (weightKg: number | null): OnboardingAnswers => ({ ...answers, profile: { ...answers.profile, weightKg } })

  it('uses the setup weight however old, with or without its day', () => {
    expect(hasLowWeight(withWeight(48), { periodic: [], healthWeights: [], setupDay: '2020-01-01', now })).toBe(true)
    expect(hasLowWeight(withWeight(48), { periodic: [], healthWeights: [], setupDay: null, now })).toBe(true)
  })

  it('uses the newest weight of all, and no weight or height is no protection', () => {
    const old = typed('weight', '2022-01-01', 48)
    expect(hasLowWeight(withWeight(68), { periodic: [old], healthWeights: [], setupDay: '2021-01-01', now })).toBe(true)
    expect(hasLowWeight(withWeight(68), { periodic: [old], healthWeights: [], setupDay: '2023-01-01', now })).toBe(false)
    expect(hasLowWeight(withWeight(48), { periodic: [old, typed('weight', '2022-05-01', 68)], healthWeights: [], setupDay: '2021-01-01', now })).toBe(false)
    expect(hasLowWeight(withWeight(null), { periodic: [typed('waist', '2026-12-01', 60)], healthWeights: [], setupDay, now })).toBe(false)
    expect(hasLowWeight({ ...answers, profile: { ...answers.profile, heightCm: null, weightKg: 48 } }, { periodic: [], healthWeights: [], setupDay, now })).toBe(false)
  })
})

// RF-277: a weight dated after today never counts as the newest (Dr. Fatima).
describe('hasLowWeight with a weight of a day that has not come yet', () => {
  const now = new Date(2026, 11, 26, 15, 0)
  const later = '2027-03-01'
  const withWeight = (weightKg: number | null): OnboardingAnswers => ({ ...answers, profile: { ...answers.profile, weightKg } })
  const isLow = (weightKg: number | null, given: Partial<Parameters<typeof hasLowWeight>[1]>) => hasLowWeight(withWeight(weightKg), { periodic: [], healthWeights: [], setupDay, now, ...given })

  it('from the health app or typed: the real lower weight counts', () => {
    const real = { day: '2026-12-26', kg: 48 }
    expect(isLow(68, { healthWeights: [{ day: later, kg: 80 }, real] })).toBe(true)
    expect(isLow(68, { periodic: [typed('weight', later, 80)], healthWeights: [real] })).toBe(true)
    expect(isLow(48, { healthWeights: [{ day: later, kg: 80 }] })).toBe(true)
  })

  it('from setup, finished while the clock was ahead: the real lower weight counts', () => {
    expect(isLow(80, { setupDay: later, healthWeights: [{ day: '2026-12-26', kg: 48 }] })).toBe(true)
  })

  // Another phone, or this one before a flight, may be a day ahead: tomorrow's can only switch the protection on.
  describe.each<[string, (day: string, kg: number) => [number | null, Partial<Parameters<typeof hasLowWeight>[1]>]]>([
    ['the health app', (day, kg) => [null, { healthWeights: [{ day, kg }] }]],
    ['a typed weight', (day, kg) => [null, { periodic: [typed('weight', day, kg)] }]],
    ['setup', (day, kg) => [kg, { setupDay: day }]],
  ])('dated tomorrow, from %s', (_name, given) => {
    const today = '2026-12-26'
    const isLowWith = (day: string, kg: number, todayKg: number) => {
      const [setupKg, sources] = given(day, kg)
      return [
        isLow(setupKg, { ...sources, healthWeights: [...(sources.healthWeights ?? []), { day: today, kg: todayKg }] }),
        isLow(setupKg, { ...sources, periodic: [...(sources.periodic ?? []), typed('weight', today, todayKg)] }),
      ]
    }

    it('low, and today normal: on', () => expect(isLowWith('2026-12-27', 48, 68)).toEqual([true, true]))
    it('normal, and today low: on', () => expect(isLowWith('2026-12-27', 68, 48)).toEqual([true, true]))
    it('both normal: off', () => expect(isLowWith('2026-12-27', 68, 68)).toEqual([false, false]))
    it("low in two days, and today normal: it doesn't count", () => expect(isLowWith('2026-12-28', 48, 68)).toEqual([false, false]))
  })

  it('is used only when no other weight is known', () => {
    expect(isLow(null, { healthWeights: [{ day: later, kg: 48 }] })).toBe(true)
    expect(isLow(48, { setupDay: later })).toBe(true)
    expect(isLow(68, { healthWeights: [{ day: later, kg: 48 }] })).toBe(false)
  })
})

describe('expiredBetween', () => {
  const between = (from: string, to: string, periodic: ReturnType<typeof typed>[] = []) => expiredBetween(answers, { periodic, healthWeights: [], setupDay, tobaccoRow: null, from, to })

  it('names the area only for the answer that became too old in between, with its day', () => {
    expect(between(addDays(setupDay, 85), addDays(setupDay, 90))).toEqual({})
    expect(between(addDays(setupDay, 90), addDays(setupDay, 91))).toEqual({ body: setupDay })
    expect(between(addDays(setupDay, 91), addDays(setupDay, 95))).toEqual({})
    expect(between(addDays(setupDay, 180), addDays(setupDay, 187))).toEqual({ familyFriends: setupDay })
  })

  it('says nothing when a newer answer still counts', () => {
    expect(between(addDays(setupDay, 90), addDays(setupDay, 91), [typed('weight', addDays(setupDay, 30), 70)])).toEqual({})
  })
})

describe('expiredDayFor', () => {
  const expired = (day: string, periodic: ReturnType<typeof typed>[] = []) => expiredDayFor(answers, 'weight', day, { periodic, healthWeights: [], setupDay })

  it('gives the day of the newest answer, setup included, once it is too old', () => {
    expect(expired(addDays(setupDay, 90))).toBeNull()
    expect(expired(addDays(setupDay, 91))).toBe(setupDay)
    expect(expired(addDays(setupDay, 91), [typed('weight', addDays(setupDay, 30), 70)])).toBeNull()
    expect(expired(addDays(setupDay, 121), [typed('weight', addDays(setupDay, 30), 70)])).toBe(addDays(setupDay, 30))
    expect(expired(addDays(setupDay, 91), [typed('weight', addDays(setupDay, -30), 70)])).toBe(setupDay)
  })

  it('an answer of a later day is not an old one', () => {
    expect(expired(addDays(setupDay, -1))).toBeNull()
  })
})
