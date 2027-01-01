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

  // RF-280: saved while the phone's clock was ahead.
  it('an answer of a day after `to` does not hide the one that became too old', () => {
    const later = addDays(setupDay, 400)
    expect(between(addDays(setupDay, 90), addDays(setupDay, 91), [typed('weight', later, 70)])).toEqual({ body: setupDay })
    expect(between(addDays(setupDay, 180), addDays(setupDay, 187), [typed('close_people', later, 3)])).toEqual({ familyFriends: setupDay })
    const healthWeights = [{ day: addDays(setupDay, 92), kg: 70 }]
    expect(expiredBetween(answers, { periodic: [], healthWeights, setupDay, tobaccoRow: null, from: addDays(setupDay, 90), to: addDays(setupDay, 91) })).toEqual({ body: setupDay })
  })

  // The score counts such a setup as given today (`setupAnswerInputs`), so the older answer isn't the reason.
  it('a setup of a day after `to` still counts as the newest answer', () => {
    const today = '2026-06-01'
    const old = typed('weight', addDays(today, -91), 70)
    const change = { periodic: [old], healthWeights: [], tobaccoRow: null, from: addDays(today, -1), to: today }
    expect(expiredBetween(answers, { ...change, setupDay: addDays(today, 400) })).toEqual({})
    expect(expiredBetween(answers, { ...change, setupDay: null })).toEqual({ body: old.answeredOn })
    expect(expiredDayFor(answers, 'weight', today, { ...change, setupDay: addDays(today, 400) })).toBeNull()
  })

  it('an answer given after `from`, on `to` at the latest, still counts as the newest', () => {
    expect(between(addDays(setupDay, 90), addDays(setupDay, 91), [typed('weight', addDays(setupDay, 91), 70)])).toEqual({})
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

  // RF-280: saved while the phone's clock was ahead.
  it('an answer of a later day does not hide the newest one until today', () => {
    const today = addDays(setupDay, 91)
    expect(expired(today, [typed('weight', addDays(today, 1), 70)])).toBe(setupDay)
    expect(expired(today, [typed('weight', today, 70), typed('weight', addDays(today, 1), 70)])).toBeNull()
    expect(expiredDayFor(answers, 'weight', today, { periodic: [], healthWeights: [{ day: addDays(today, 60), kg: 70 }], setupDay })).toBe(setupDay)
  })
})

// RF-279 and RF-286: a weight whose date was certainly wrong (the phone's clock was ahead). Nobody can tell which weight is
// right, so both count (Dr. Fatima, 1 Jan 2027).
describe('hasLowWeight with a weight whose date was wrong', () => {
  const wrongDay = '2027-01-05'
  const realDay = '2027-01-04'
  type Weight = { day: string; kg: number; dateWasWrong?: true }
  const early = (kg: number, day = wrongDay): Weight => ({ day, kg, dateWasWrong: true })
  const real = (kg: number, day = realDay): Weight => ({ day, kg })
  const fromHealthApp = (weight: Weight) => ({ healthWeights: [weight] })
  const typedIn = ({ day, kg, ...mark }: Weight) => ({ periodic: [{ ...typed('weight', day, kg), ...mark }] })
  type Given = Partial<Pick<Parameters<typeof hasLowWeight>[1], 'periodic' | 'healthWeights'>>
  const isLowOn = (day: string, given: Given[], setupKg: number | null = null) => {
    const [year, month, date] = day.split('-').map(Number)
    return hasLowWeight(
      { ...answers, profile: { ...answers.profile, weightKg: setupKg } },
      {
        periodic: given.flatMap(({ periodic = [] }) => periodic),
        healthWeights: given.flatMap(({ healthWeights = [] }) => healthWeights),
        setupDay,
        now: new Date(year!, month! - 1, date, 15, 0),
      },
    )
  }

  describe.each([
    ['both from the health app', fromHealthApp, fromHealthApp],
    ['both typed', typedIn, typedIn],
    ['the early one typed', typedIn, fromHealthApp],
    ['the real one typed', fromHealthApp, typedIn],
  ])('%s', (_name, earlyFrom, realFrom) => {
    it.each([['the real one', 80, 48], ['the early one', 48, 80]])('%s is low: on from its day to day 90', (_which, earlyKg, realKg) => {
      const given = [earlyFrom(early(earlyKg)), realFrom(real(realKg))]
      expect(isLowOn(wrongDay, given)).toBe(true)
      expect(isLowOn(addDays(wrongDay, 90), given)).toBe(true)
    })

    it('on day 91 only the newest counts', () => {
      const day = addDays(wrongDay, 91)
      expect(isLowOn(day, [earlyFrom(early(80)), realFrom(real(48))])).toBe(false)
      expect(isLowOn(day, [earlyFrom(early(48)), realFrom(real(80))])).toBe(true)
    })

    it('the early one is low: on before its day too', () => {
      expect(isLowOn('2027-01-02', [earlyFrom(early(48)), realFrom(real(80, '2027-01-02'))])).toBe(true)
    })

    it('neither is low: off', () => expect(isLowOn(wrongDay, [earlyFrom(early(80)), realFrom(real(79))])).toBe(false))

    it('a weight of a later day ends it, also when it is typed or from the health app', () => {
      for (const later of [fromHealthApp(real(79, '2027-01-06')), typedIn(real(79, '2027-01-06'))]) {
        expect(isLowOn('2027-01-06', [earlyFrom(early(48)), realFrom(real(48)), later])).toBe(false)
      }
    })

    it('a later one that was saved early too does not end it', () => {
      const later = [fromHealthApp(early(79, '2027-01-06')), typedIn(early(79, '2027-01-06'))]
      for (const next of later) expect(isLowOn('2027-01-06', [earlyFrom(early(80)), realFrom(real(48)), next])).toBe(true)
    })
  })

  it('dated a year ahead: from the start until day 90 after its date, without a pause', () => {
    const wrong = '2028-01-05'
    const given = [fromHealthApp(early(48, wrong)), fromHealthApp(real(80, '2027-01-01'))]
    const realLow = [fromHealthApp(early(80, wrong)), fromHealthApp(real(48, '2027-01-01'))]
    for (const day of ['2027-01-01', '2027-04-02', '2027-09-01', '2028-01-04', wrong, addDays(wrong, 90)]) {
      expect(isLowOn(day, given)).toBe(true)
      expect(isLowOn(day, realLow)).toBe(true)
    }
    expect(isLowOn(addDays(wrong, 91), realLow)).toBe(false)
    // Deleted in Profile: off at once.
    expect(isLowOn('2027-09-01', given.slice(1))).toBe(false)
  })

  it.each([
    ['a day', realDay],
    ['20 days', addDays(wrongDay, -20)],
  ])('each weight has a wrong date, %s apart: the older one counts as long as the newest does, then it ends', (_name, olderDay) => {
    const given = [fromHealthApp(early(80)), fromHealthApp(early(48, olderDay))]
    for (const day of [wrongDay, addDays(olderDay, 91), '2027-04-05']) expect(isLowOn(day, given)).toBe(true)
    expect(isLowOn('2027-04-06', given)).toBe(false)
  })

  it.each<[string, Given[], number | null]>([
    ['typed', [typedIn(real(80, '2026-12-01'))], null],
    ['from setup', [], 80],
  ])('each weight from the health app has a wrong date, and an older one without is known, %s: both count until day 90 of the newest', (_name, older, setupKg) => {
    const given = [fromHealthApp(early(80)), fromHealthApp(early(48, realDay)), ...older]
    for (const day of [wrongDay, '2027-04-05']) expect(isLowOn(day, given, setupKg)).toBe(true)
    expect(isLowOn('2027-04-06', given, setupKg)).toBe(false)
    // Without the low one (deleted, or emptied for a newer one) it is off at once.
    expect(isLowOn('2027-04-05', [fromHealthApp(early(80)), ...older], setupKg)).toBe(false)
    // A newer weight with a date that seems right ends it.
    expect(isLowOn('2027-04-05', [...given, typedIn(real(79, '2027-01-06'))], setupKg)).toBe(false)
  })

  it.each<[string, Given, 'emptied' | 'still saved']>([
    ['from the health app, still ahead', fromHealthApp(early(80, '2027-06-01')), 'emptied'],
    ['typed for the same day', typedIn(early(80)), 'still saved'],
    ['typed for the next day', typedIn(early(80, '2027-01-06')), 'still saved'],
  ])('a third weight with a wrong date, %s: the low one counts as long as the health app\'s newest one does', (_name, third, lowOnDay91) => {
    const low = fromHealthApp(early(48, '2026-12-16'))
    const others = [fromHealthApp(early(80)), third]
    for (const day of ['2027-03-17', '2027-04-05']) expect(isLowOn(day, [...others, low])).toBe(true)
    // Storage empties the low one on this day. Next to one that is still ahead the check relies on that.
    expect(isLowOn('2027-04-06', lowOnDay91 === 'emptied' ? others : [...others, low])).toBe(false)
  })

  // Dr. Fatima, 1 Jan 2027: a weight whose date seems right takes the place of the other one from its own day on.
  describe.each([
    ['typed', typedIn],
    ['from the health app', fromHealthApp],
  ])('two with a wrong date, then one between them whose date seems right, %s', (_name, from) => {
    const between = from(real(79, '2026-12-20'))

    it('the older one is the low one: off', () => {
      const given = [fromHealthApp(early(80)), fromHealthApp(early(48, '2026-12-16')), between]
      for (const day of [wrongDay, '2027-03-16', '2027-04-05']) expect(isLowOn(day, given)).toBe(false)
    })

    it('the newest one is the low one: on until a later weight whose date seems right', () => {
      const given = [fromHealthApp(early(48)), fromHealthApp(early(80, '2026-12-16')), between]
      // Also after day 90: then it is the last known weight, however old.
      for (const day of [wrongDay, '2027-04-05', '2027-04-06']) expect(isLowOn(day, given)).toBe(true)
      expect(isLowOn('2027-01-07', [...given, typedIn(real(79, '2027-01-07'))])).toBe(false)
    })
  })

  // Dr. Fatima, 1 Jan 2027: one whose date seems right, for the same day, takes its place. Until day 90 after its own date it counts itself.
  it.each<[string, Given, Given, number | null]>([
    ['typed', fromHealthApp(early(48, realDay)), typedIn(real(79)), null],
    ['from the health app', typedIn(early(48, realDay)), fromHealthApp(real(79)), null],
    ['from setup', fromHealthApp(early(48, setupDay)), {}, 79],
  ])('the older one is low, and one for its day whose date seems right is known, %s: off after day 90 of its date', (_name, low, sameDay, setupKg) => {
    const lowDay = low.healthWeights?.[0]?.day ?? low.periodic?.[0]?.answeredOn ?? ''
    const newest = fromHealthApp(early(80, addDays(lowDay, 1)))
    const given = [newest, low, sameDay]
    expect(isLowOn(addDays(lowDay, 90), given, setupKg)).toBe(true)
    expect(isLowOn(addDays(lowDay, 91), given, setupKg)).toBe(false)
  })

  it('the older one without a wrong date keeps counting next to them', () => {
    expect(isLowOn('2027-04-05', [fromHealthApp(early(80)), fromHealthApp(early(79, realDay)), typedIn(real(48, '2026-12-01'))])).toBe(true)
  })

  it('a weight typed on its day counts next to it, whichever is low', () => {
    expect(isLowOn(wrongDay, [fromHealthApp(early(80)), typedIn(real(48, wrongDay))])).toBe(true)
    expect(isLowOn(wrongDay, [fromHealthApp(early(48)), typedIn(real(80, wrongDay))])).toBe(true)
  })

  it('the weight from setup is the other one too', () => {
    expect(isLowOn(wrongDay, [fromHealthApp(early(80))], 48)).toBe(true)
  })

  it('a phone that is really a day ahead: off when nothing is low', () => {
    // Saved in the morning of its own day in Tokyo, so it has no yes.
    const ahead = typed('weight', wrongDay, 80)
    expect(isLowOn(realDay, [{ periodic: [ahead] }, fromHealthApp(real(79))])).toBe(false)
    expect(isLowOn(wrongDay, [{ periodic: [ahead] }, fromHealthApp(real(48))])).toBe(false)
  })
})
