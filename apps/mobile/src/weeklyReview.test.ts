import { currentScoringConfig, familyFriendsFromWeeks, type PillarId, type PillarResult, type ScoreResult } from '@tothe100/core-scoring'
import type { FocusRecord, PeriodicAnswerRecord, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import type { ReviewDay } from './onboardingAnswers'
import { historyFromSetup, nextReviewDay, reviewDayEntryFor, withReviewDay } from './reviewDays'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { focusIdeaById, focusLibrary, who5Enabled } from './consts'
import {
  canCarryFocusForward,
  catchUpQuestionFor,
  currentFocusFor,
  dismissedPillarsFor,
  emptyLocalState,
  firstReviewDayFor,
  focusAreasFor,
  focusToSave,
  ideasFor,
  isFirstReview,
  isFocusShown,
  isOnboardingFocusDue,
  isOfferedIdea,
  isQuietWeek,
  isReviewEligible,
  hasSmartScaleFor,
  monthlyDueFor,
  onboardingStrengthWeekStart,
  runningFocusRows,
  otherDaysFor,
  planReview,
  quarterlyDueFor,
  quitOfferFor,
  reviewWeekFor,
  skippedWeekFor,
  socialDaysPatch,
  stepLineFor,
  suggestedAreaFor,
  wentWellLines,
  withCatchUpOffered,
  type FocusChoice,
  type IdeaFilter,
  type IdeaOffer,
  type WeekFacts,
} from './weeklyReview'
import { weeklyScoringSources } from './weeklyReviewScore'

// Offered every idea that has no person-specific guard. A former smoker, so Smoke-free has `cravingPlan` (8.2).
const plainOffer: IdeaOffer = {
  wheelchair: false,
  smokeAtHome: null,
  hasRecentSteps: true,
  drinksAlcohol: true,
  canOfferAlcoholFreeDay: true,
  lowBmi: false,
  tobaccoStatus: 'formerSmoker',
  heldBackIdeas: [],
}
const plainFilter: IdeaFilter = { ...plainOffer, typicalDay: null, excludeAction: null }

// Sunday 29 November 2026 is a review day for the default review day (Sunday).
const sunday = '2026-11-29'
const week = reviewWeekFor(sunday)

const weekRow = (weekStart: string, answers: Partial<WeeklyAnswersRecord> = {}): WeeklyAnswersRecord => ({
  id: `w-${weekStart}`,
  weekStart,
  socialDays: null,
  callShare: null,
  strengthDays: null,
  sittingHours: null,
  tvHours: null,
  cigarettes: null,
  completedAt: null,
  updatedAt: 't',
  ...answers,
})

const periodic = (answerType: PeriodicAnswerRecord['answerType'], answeredOn: string, value = 1): PeriodicAnswerRecord => ({
  id: `p-${answerType}-${answeredOn}`,
  answerType,
  answeredOn,
  value,
  itemAnswers: null,
  updatedAt: 't',
})

const focusRow = (weekStart: string, answers: Partial<FocusRecord> = {}): FocusRecord => ({
  id: `f-${weekStart}`,
  weekStart,
  pillar: 'activity',
  action: 'activity.walkAfterDinner',
  progressDays: 0,
  dismissedPillars: [],
  updatedAt: 't',
  ...answers,
})

describe('review weeks', () => {
  it('runs on the 7 days ending on the review day; focus starts the day after', () => {
    expect(week).toMatchObject({ weekStart: '2026-11-23', focusWeekStart: '2026-11-30' })
    expect(week.days).toHaveLength(7)
    expect(week.days.at(-1)).toBe(sunday)
  })

  it('test 1: review day on onboarding day 2 has no review; the first one is a week later (day 9)', () => {
    expect(isReviewEligible(sunday, '2026-11-28')).toBe(false)
    expect(firstReviewDayFor('2026-11-28', historyFromSetup('sun'))).toBe('2026-12-06')
  })

  it('test 2: review day on onboarding day 3 runs and is the first review', () => {
    expect(isReviewEligible(sunday, '2026-11-27')).toBe(true)
    expect(isFirstReview(sunday, '2026-11-27', historyFromSetup('sun'))).toBe(true)
    expect(isFirstReview('2026-12-06', '2026-11-27', historyFromSetup('sun'))).toBe(false)
  })

  it('H2: the onboarding strength week is the one before the review week containing the onboarding day', () => {
    // Onboarding Wednesday 25 November: its review week is 23-29 November, so the row is for 16 November.
    expect(onboardingStrengthWeekStart('2026-11-25', historyFromSetup('sun'))).toBe('2026-11-16')
  })
})

describe('the plan (section 3)', () => {
  const base = {
    asksTypicalDay: false,
    asksStrength: true,
    asksSitting: true,
    asksCigarettes: false,
    hasOtherDays: false,
    monthly: { who5: false, weight: false },
    quarterly: { purpose: false, closePeople: false, groups: false, waist: false },
  }

  it('a normal week: step 1, social, strength, sitting and TV, focus', () => {
    expect(planReview(base)).toEqual(['week', 'social', 'strength', 'sitting', 'focus'])
  })

  it('without sitting and TV for someone whose steps do not count (PRD-002)', () => {
    expect(planReview({ ...base, asksSitting: false })).toEqual(['week', 'social', 'strength', 'focus'])
  })

  it('the first review asks "Your typical day" first', () => {
    expect(planReview({ ...base, asksTypicalDay: true })[1]).toBe('typicalDay')
  })

  it('test 18: monthly and quarterly both due shows only the monthly block', () => {
    const screens = planReview({
      ...base,
      monthly: { who5: true, weight: true },
      quarterly: { purpose: true, closePeople: true, groups: true, waist: false },
    })
    expect(screens).toEqual(['week', 'social', 'strength', 'sitting', 'who5.0', 'who5.1', 'who5.2', 'who5.3', 'who5.4', 'weight', 'focus'])
  })

  it('step lines count only the screens of their block', () => {
    const screens = planReview({ ...base, asksCigarettes: true, hasOtherDays: true })
    expect(stepLineFor(screens, 2)).toEqual({ block: 'questions', current: 2, total: 5 })
    expect(stepLineFor(screens, screens.length - 1)).toMatchObject({ block: 'focus' })
  })
})

describe('monthly block (section 6)', () => {
  const input = {
    isFirstReview: false,
    reviewDay: sunday,
    today: '2026-11-30',
    language: 'en' as const,
    periodic: [],
    state: emptyLocalState,
    onboardingWeightDay: null,
    hasSmartScale: false,
  }

  it('never in the first review', () => {
    expect(monthlyDueFor({ ...input, isFirstReview: true })).toEqual({ who5: false, weight: false })
  })

  it('WHO-5 stays off while the licence flag is off (every language at launch)', () => {
    expect(monthlyDueFor(input).who5).toBe(false)
  })

  it('weight is due without a smart scale when the latest weight is older than 28 days', () => {
    expect(monthlyDueFor({ ...input, onboardingWeightDay: '2026-10-01' }).weight).toBe(true)
    expect(monthlyDueFor({ ...input, periodic: [periodic('weight', '2026-11-15', 70)] }).weight).toBe(false)
    expect(monthlyDueFor({ ...input, hasSmartScale: true }).weight).toBe(false)
  })

  it('a smart scale: a saved weight from the health app of the last 35 days, only with health information on', () => {
    const from = (days: string[], isHealthOn = true) => hasSmartScaleFor(days.map((day) => ({ day, kg: 72.4 })), { reviewDay: sunday, today: '2026-11-30', isHealthOn })
    expect(from(['2026-10-25'])).toBe(true)
    expect(from(['2026-10-24'])).toBe(false)
    expect(from(['2026-10-24', '2026-11-20'])).toBe(true)
    // The review day was Sunday and it is opened on Monday, after stepping on the scale.
    expect(from(['2026-11-30'])).toBe(true)
    expect(from([])).toBe(false)
    expect(from(['2026-11-28'], false)).toBe(false)
  })

  // RF-277: saved while the clock was ahead, it would keep the question away until its day.
  it('a weight of a day that has not come yet, from the health app or typed: the question still comes', () => {
    expect(hasSmartScaleFor([{ day: '2026-12-01', kg: 72.4 }], { reviewDay: sunday, today: '2026-11-30', isHealthOn: true })).toBe(false)
    const old = periodic('weight', '2026-10-01', 70)
    expect(monthlyDueFor({ ...input, periodic: [periodic('weight', '2027-03-01', 80), old] }).weight).toBe(true)
    expect(monthlyDueFor({ ...input, periodic: [old], onboardingWeightDay: '2027-03-01' }).weight).toBe(true)
    expect(monthlyDueFor({ ...input, periodic: [periodic('weight', '2026-11-30', 70)] }).weight).toBe(false)
  })

  // RF-280.
  it('WHO-5 of a later day this month does not count as given', () => {
    const flag = jest.replaceProperty(who5Enabled, 'en', true)
    const early = { ...input, reviewDay: '2026-11-08', today: '2026-11-09' }
    const given = (day: string) => monthlyDueFor({ ...early, periodic: [periodic('who5', day, 15)] }).who5
    expect(given('2026-11-10')).toBe(true)
    expect(given('2026-11-09')).toBe(false)
    expect(given('2026-11-01')).toBe(false)
    flag.restore()
  })
})

describe('quarterly block (section 7)', () => {
  const input = { reviewDay: sunday, today: '2026-11-30', firstReviewDay: '2026-08-30', periodic: [], state: emptyLocalState, onboardingClosePeopleDay: null }

  it('test 19: due 13 weeks after the first review; waist only for users who added one', () => {
    expect(quarterlyDueFor(input)).toEqual({ purpose: true, closePeople: true, groups: true, waist: false })
    expect(quarterlyDueFor({ ...input, periodic: [periodic('waist', '2026-01-01', 80)] }).waist).toBe(true)
  })

  it('not before 13 weeks, and not again within 13 weeks of the last block', () => {
    expect(quarterlyDueFor({ ...input, firstReviewDay: '2026-09-06' }).purpose).toBe(false)
    expect(quarterlyDueFor({ ...input, state: { ...emptyLocalState, lastQuarterlyOn: '2026-10-04' } }).purpose).toBe(false)
  })

  it('a recent answer is not due again', () => {
    expect(quarterlyDueFor({ ...input, periodic: [periodic('purpose', '2026-11-01', 3)] }).purpose).toBe(false)
  })

  // RF-280: saved while the phone's clock was ahead.
  it.each([
    ['purpose', 'purpose'],
    ['close_people', 'closePeople'],
    ['groups', 'groups'],
    ['waist', 'waist'],
  ] as const)('an answer of a day after today does not count as given: %s', (type, item) => {
    const due = (...days: string[]) => quarterlyDueFor({ ...input, periodic: days.map((day) => periodic(type, day, 1)) })[item]
    expect(due('2026-12-01')).toBe(true)
    expect(due('2026-12-01', '2026-01-01')).toBe(true)
    expect(due('2026-12-01', '2026-11-20')).toBe(false)
    // The review day was Sunday and it is opened on Monday.
    expect(due('2026-11-30')).toBe(false)
  })

  it('a setup day after today does not count for close people', () => {
    expect(quarterlyDueFor({ ...input, onboardingClosePeopleDay: '2026-12-01' }).closePeople).toBe(true)
    expect(quarterlyDueFor({ ...input, onboardingClosePeopleDay: '2026-11-01' }).closePeople).toBe(false)
  })

  it('a last block dated after today does not hold this one back', () => {
    const after = (lastQuarterlyOn: string) => quarterlyDueFor({ ...input, state: { ...emptyLocalState, lastQuarterlyOn } }).purpose
    expect(after('2027-03-07')).toBe(true)
    expect(after(sunday)).toBe(false)
  })
})

describe('fill in other days (5.6)', () => {
  it('test 14: lists earlier empty days newest first, never today or days before onboarding', () => {
    const records = [checkInRecord('2026-11-26', { goodGroups: ['fruit'], limitAnswer: false, drinks: 0 }), checkInRecord('2026-11-28', { mood: 3 })]
    expect(otherDaysFor({ week, today: sunday, onboardingDay: '2026-11-24', records, isDrinker: true })).toEqual(
      ['2026-11-28', '2026-11-27', '2026-11-25', '2026-11-24'].map((day) => ({ day, asksFood: true })),
    )
  })

  it('is not shown with 4 or more check-in days', () => {
    const records = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'].map((day) => checkInRecord(day, { mood: 3, drinks: 0 }))
    expect(otherDaysFor({ week, today: sunday, onboardingDay: '2026-11-01', records, isDrinker: true })).toEqual([])
  })
})

// RF-260 (Dr. Fatima and Kataoka, 1 Jan 2027).
describe('fill in other days: a day with one of the two food questions answered', () => {
  const complete = { goodGroups: ['fruit'], limitAnswer: false }
  const halves = [
    ['only what was eaten, as after a snapped meal', { goodGroups: ['vegetables'] }],
    ['only "No" to the limit foods', { limitAnswer: false }],
    ['"Yes" to the limit foods, with no food chosen', { limitAnswer: true }],
    ['what was eaten, and "Yes" with no food chosen', { goodGroups: [], limitAnswer: true, limitGroups: [] }],
  ] as const
  const daysFor = (records: Parameters<typeof otherDaysFor>[0]['records'], { isDrinker = false, onboardingDay = '2026-11-01' } = {}) =>
    otherDaysFor({ week, today: sunday, onboardingDay, records, isDrinker }).map(({ day }) => day)
  const record = (day: string, answers: Parameters<typeof checkInRecord>[1]) => checkInRecord(day, answers)
  const moods = (days: readonly string[]) => days.map((day) => checkInRecord(day, { mood: 3 }))

  it.each(halves)('is listed with the others below 4 check-in days: %s', (_name, half) => {
    expect(daysFor([record('2026-11-27', half), record('2026-11-28', complete)])).toEqual(['2026-11-27', '2026-11-26', '2026-11-25', '2026-11-24', '2026-11-23'])
  })

  it.each(halves)('is the only kind listed with 4 check-in days: %s', (_name, half) => {
    expect(daysFor([record('2026-11-25', half), record('2026-11-27', half), ...moods(['2026-11-24', '2026-11-26'])])).toEqual(['2026-11-27', '2026-11-25'])
  })

  it('3 check-in days list every open day, 4 only the half-answered one', () => {
    const three = [record('2026-11-27', { goodGroups: ['fruit'] }), ...moods(['2026-11-25', '2026-11-26'])]
    expect(daysFor(three)).toHaveLength(6)
    expect(daysFor([...three, ...moods(['2026-11-24'])])).toEqual(['2026-11-27'])
  })

  it('with 4 check-in days: listed with 2 complete food days, not with 3, today counted too', () => {
    const half = record('2026-11-26', { goodGroups: ['fruit'] })
    const two = [half, record('2026-11-24', complete), record('2026-11-25', complete), ...moods(['2026-11-27'])]
    expect(daysFor(two)).toEqual(['2026-11-26'])
    expect(daysFor([...two, record('2026-11-28', complete)])).toEqual([])
    expect(daysFor([...two, record(sunday, complete)])).toEqual([])
  })

  it('with 4 check-in days: never today or a day before setup', () => {
    const half = { goodGroups: ['fruit'] }
    const records = [record('2026-11-23', half), record('2026-11-25', half), record(sunday, half), record('2026-11-26', { mood: 3 }), record('2026-11-27', complete)]
    expect(daysFor(records, { onboardingDay: '2026-11-24' })).toEqual(['2026-11-25'])
  })
})

// RF-310 (Dr. Fatima, 2 January 2027, rulings-2027-01-02-step3.md, section 8).
describe('fill in other days: a day without a drinks answer, with 4 or more check-in days', () => {
  const needed = currentScoringConfig.minimumData.alcoholDaysAnswered
  const food = { goodGroups: ['fruit'], limitAnswer: false }
  const half = { goodGroups: ['fruit'] }
  type Answers = Parameters<typeof checkInRecord>[1]
  const daysFor = (answers: Record<string, Answers>, { isDrinker = true, onboardingDay = '2026-11-01' } = {}) =>
    otherDaysFor({ week, today: sunday, onboardingDay, records: Object.entries(answers).map(([day, given]) => checkInRecord(day, given)), isDrinker })
  const onlyAlcohol = (...days: string[]) => days.map((day) => ({ day, asksFood: false }))
  const answered = (count: number, given: Answers) => Object.fromEntries(week.days.slice(0, count).map((day) => [day, given]))

  it('lists them for a person who drinks, for Alcohol alone, newest first', () => {
    const records = answered(needed, { mood: 3 })
    expect(daysFor(records)).toEqual(onlyAlcohol('2026-11-28', '2026-11-27', '2026-11-26', '2026-11-25', '2026-11-24', '2026-11-23'))
    expect(daysFor(records, { isDrinker: false })).toEqual([])
  })

  it('until the week has the days Alcohol needs, today counted too', () => {
    const short = { ...answered(needed - 1, { ...food, drinks: 0 }), '2026-11-27': { mood: 3 } }
    expect(daysFor(short)).toEqual(onlyAlcohol('2026-11-28', '2026-11-27', '2026-11-26'))
    expect(daysFor({ ...short, [sunday]: { drinks: 2 } })).toEqual([])
    expect(daysFor(answered(needed, { ...food, drinks: 0 }))).toEqual([])
  })

  it('a number that came from a log is an answer', () => {
    const records = week.days.slice(0, needed).map((day, index) => ({ ...checkInRecord(day, { ...food, drinks: index === 0 ? null : 1 }), ...(index === 1 ? { drinksFromLog: true as const } : {}) }))
    expect(otherDaysFor({ week, today: sunday, onboardingDay: '2026-11-01', records, isDrinker: true })).toEqual(onlyAlcohol('2026-11-28', '2026-11-27', '2026-11-23'))
  })

  it('never today or a day before setup', () => {
    expect(daysFor({ ...answered(5, { mood: 3 }), [sunday]: { mood: 3 } }, { onboardingDay: '2026-11-27' })).toEqual(onlyAlcohol('2026-11-28', '2026-11-27'))
  })

  it('a half-answered food day asks food too, while Food still needs days', () => {
    const records = { ...answered(needed, { mood: 3 }), '2026-11-27': half }
    expect(daysFor(records)).toEqual(['2026-11-28', '2026-11-27', '2026-11-26', '2026-11-25', '2026-11-24', '2026-11-23'].map((day) => ({ day, asksFood: day === '2026-11-27' })))
    expect(daysFor({ ...answered(3, food), '2026-11-27': half }).find(({ day }) => day === '2026-11-27')).toEqual({ day: '2026-11-27', asksFood: false })
  })

  it('below 4 check-in days both are asked, as before', () => {
    expect(daysFor(answered(3, { mood: 3 })).every(({ asksFood }) => asksFood)).toBe(true)
  })
})

describe('what went well (4.1)', () => {
  const facts = (overrides: Partial<WeekFacts> = {}): WeekFacts => ({
    days: week.days,
    records: [],
    loggedVegetableDays: [],
    stepsByDay: new Map(),
    stepGoal: 8000,
    activityMeasured: true,
    sleepHoursByDay: new Map(),
    quitMode: false,
    isDrinker: true,
    ...overrides,
  })

  it('shows the first two lines that qualify, in order', () => {
    const records = week.days.slice(0, 4).map((day) => checkInRecord(day, { drinks: 0, goodGroups: ['vegetables'] }))
    const steps = new Map(week.days.slice(0, 3).map((day) => [day, 9000]))
    expect(wentWellLines(facts({ records, stepsByDay: steps }))).toEqual([
      { kind: 'stepsDays', count: 3, goal: 8000 },
      { kind: 'alcoholFreeDays', count: 4 },
    ])
  })

  it('F8: alcohol-free days only for drinkers, and only days answered "None"', () => {
    const records = [checkInRecord(week.days[0] ?? '', { drinks: 0 }), checkInRecord(week.days[1] ?? '', { drinks: 0 }), checkInRecord(week.days[2] ?? '', { mood: 3 })]
    expect(wentWellLines(facts({ records, isDrinker: false }))).toEqual([])
    expect(wentWellLines(facts({ records }))).toEqual([{ kind: 'alcoholFreeDays', count: 2 }])
  })

  it('a quiet week has no answers, no steps and no sleep', () => {
    expect(isQuietWeek(facts())).toBe(true)
    expect(isQuietWeek(facts({ sleepHoursByDay: new Map([[sunday, 7]]) }))).toBe(false)
  })
})

describe('answers (rule 1: unanswered is not "no")', () => {
  it('test 6: social days 0 stores 0 and clears the call share', () => {
    expect(socialDaysPatch(0)).toEqual({ socialDays: 0, callShare: null })
    expect(socialDaysPatch(null)).toEqual({ socialDays: null, callShare: null })
    expect(socialDaysPatch(4)).toEqual({ socialDays: 4 })
  })
})

describe('quit offer (5.5, Dr. Fatima F3)', () => {
  const base = { weekStart: week.weekStart, weeks: [weekRow('2026-11-16', { cigarettes: 12 })], onboardingPerDay: 15, shownOn: null, today: sunday }

  it('offers "lower" below the last answered week, "zero" at 0, nothing otherwise', () => {
    expect(quitOfferFor({ ...base, answer: 10 })).toBe('lower')
    expect(quitOfferFor({ ...base, answer: 0 })).toBe('zero')
    expect(quitOfferFor({ ...base, answer: 12 })).toBeNull()
    expect(quitOfferFor({ ...base, answer: null })).toBeNull()
  })

  it('compares with onboarding when no week in the last 8 is answered', () => {
    expect(quitOfferFor({ ...base, weeks: [], answer: 14 })).toBe('lower')
  })

  it('is not shown again for 4 weeks after it was shown', () => {
    expect(quitOfferFor({ ...base, answer: 10, shownOn: '2026-11-08' })).toBeNull()
    expect(quitOfferFor({ ...base, answer: 10, shownOn: '2026-10-31' })).toBe('lower')
  })
})

describe('focus (section 8, H8)', () => {
  const sundays = historyFromSetup('sun')

  it("Home's focus is the latest row that started on or before today, up to its last day", () => {
    const rows = [focusRow('2026-11-16'), focusRow('2026-11-23', { pillar: 'sleep' }), focusRow('2026-11-30')]
    expect(currentFocusFor(rows, sunday, sundays)?.weekStart).toBe('2026-11-23')
    expect(currentFocusFor([focusRow('2026-11-19')], sunday, sundays)).toBeNull()
  })

  it('a saved review ends the focus of its week from the next day; a skipped one, or a focus chosen on review day, does not', () => {
    const running = focusRow('2026-11-23')
    const next = focusRow('2026-11-30')
    const saved = [weekRow('2026-11-23', { completedAt: 't' })]
    expect(runningFocusRows({ focus: [running], weeks: saved }, '2026-11-29')).toEqual([running])
    expect(runningFocusRows({ focus: [running], weeks: saved }, '2026-11-30')).toEqual([])
    expect(runningFocusRows({ focus: [running, next], weeks: saved }, '2026-11-30')).toEqual([next])
    expect(runningFocusRows({ focus: [running], weeks: [weekRow('2026-11-23')] }, '2026-11-30')).toEqual([running])
    const changedOnReviewDay = focusRow('2026-11-23', { countsFrom: '2026-11-29' })
    expect(runningFocusRows({ focus: [changedOnReviewDay], weeks: saved }, '2026-11-30')).toEqual([changedOnReviewDay])
    const newOnReviewDay = focusRow('2026-11-29')
    expect(runningFocusRows({ focus: [newOnReviewDay], weeks: saved }, '2026-11-30')).toEqual([newOnReviewDay])
  })

  describe('the focus on the day after a review, from what "Save my week" writes', () => {
    const monday = '2026-11-30'
    const reviewed = [weekRow('2026-11-23', { completedAt: 't' })]
    const focusAfter = (current: FocusRecord, choice: FocusChoice, options: { hasActiveQuitPlan?: boolean; offer?: IdeaOffer } = {}) => {
      const next = focusToSave(choice, { focusWeekStart: monday, current, suggested: null, ...options })
      const rows = next ? [current, focusRow(monday, next)] : [current]
      const focus = currentFocusFor(runningFocusRows({ focus: rows, weeks: reviewed }, monday), monday, sundays)
      return focus && { weekStart: focus.weekStart, action: focus.action }
    }
    const walk = focusRow('2026-11-23')
    const oneOff = focusRow('2026-11-23', { pillar: 'familyFriends', action: 'familyFriends.trySomething' })
    const smokeFree = focusRow('2026-11-23', { pillar: 'smokeFree', action: 'smokeFree.cravingPlan' })

    it.each<[string, FocusChoice]>([['"Keep"', { kind: 'keep' }], ['nothing ticked', { kind: 'none' }]])('%s: a normal focus is carried on', (_name, choice) => {
      expect(focusAfter(walk, choice)).toEqual({ weekStart: monday, action: walk.action })
    })

    it('a one-off that was done ends; one that was not done is carried on', () => {
      expect(focusAfter(oneOff, { kind: 'none' }, { offer: { ...plainOffer, heldBackIdeas: [oneOff.action] } })).toBeNull()
      expect(focusAfter(oneOff, { kind: 'none' }, { offer: plainOffer })).toEqual({ weekStart: monday, action: oneOff.action })
    })

    it('with a quit plan only a Smoke-free focus ends', () => {
      expect(focusAfter(smokeFree, { kind: 'none' }, { hasActiveQuitPlan: true })).toBeNull()
      expect(focusAfter(walk, { kind: 'none' }, { hasActiveQuitPlan: true })).toEqual({ weekStart: monday, action: walk.action })
      expect(focusAfter(smokeFree, { kind: 'none' })).toEqual({ weekStart: monday, action: smokeFree.action })
    })
  })

  it('the focus from setup is saved once, also on a second phone after its last day (RF-294)', () => {
    // Setup on Friday 27 November: that focus ended on Sunday.
    const fromSetup = focusRow('2026-11-27')
    expect(currentFocusFor([fromSetup], '2026-11-30', sundays)).toBeNull()
    expect(isOnboardingFocusDue([fromSetup], '2026-11-30', '2026-11-27')).toBe(false)
    expect(isOnboardingFocusDue([], '2026-11-30', '2026-11-27')).toBe(true)
  })

  it('a skipped review: the focus ends on the review day (RF-294)', () => {
    const running = focusRow('2026-11-23')
    const skipped = { focus: [running], weeks: [weekRow('2026-11-23', { socialDays: 2 })] }
    expect(currentFocusFor(runningFocusRows(skipped, sunday), sunday, sundays)).toEqual(running)
    expect(currentFocusFor(runningFocusRows(skipped, '2026-11-30'), '2026-11-30', sundays)).toBeNull()
  })

  it('a changed review day: the focus ends the day after the review that was saved, not after the old day', () => {
    // Started after the review of Sunday 22 November, which must not end it.
    const running = focusRow('2026-11-23')
    const sundayBefore = weekRow('2026-11-16', { completedAt: 't' })
    const focusOn = (day: string, reviewWeekStart: string, reviewDay: ReviewDay) =>
      currentFocusFor(runningFocusRows({ focus: [running], weeks: [sundayBefore, weekRow(reviewWeekStart, { completedAt: 't' })] }, day), day, [...sundays, { fromDay: '2026-11-26', day: reviewDay }])
    // Earlier: Saturday 28 November.
    expect(focusOn('2026-11-28', '2026-11-22', 'sat')).toEqual(running)
    expect(focusOn('2026-11-29', '2026-11-22', 'sat')).toBeNull()
    // Later: Monday 30 November, so that day still has it.
    expect(focusOn('2026-11-30', '2026-11-24', 'mon')).toEqual(running)
    expect(focusOn('2026-12-01', '2026-11-24', 'mon')).toBeNull()
  })

  it('test 21: nothing ticked keeps this week\'s focus as a copy with progress 0', () => {
    const current = focusRow('2026-11-23', { progressDays: 4 })
    expect(focusToSave({ kind: 'none' }, { focusWeekStart: '2026-11-30', current, suggested: 'activity' })).toEqual({
      weekStart: '2026-11-30',
      pillar: 'activity',
      action: 'activity.walkAfterDinner',
      progressDays: 0,
      dismissedPillars: [],
    })
    expect(focusToSave({ kind: 'none' }, { focusWeekStart: '2026-11-30', current: null, suggested: 'activity' })).toBeNull()
  })

  it('test 22: another area than the suggested one dismisses the suggestion', () => {
    const idea = focusIdeaById('sleep.sameBedtime')
    if (!idea) throw new Error('missing idea')
    expect(focusToSave({ kind: 'idea', idea }, { focusWeekStart: '2026-11-30', current: null, suggested: 'activity' })?.dismissedPillars).toEqual(['activity'])
    expect(dismissedPillarsFor([focusRow('2026-11-23', { dismissedPillars: ['activity'] })], '2026-11-30')).toEqual(['activity'])
  })

  it('filters ideas for shift work, and leaves out this week\'s action', () => {
    const noSteps = { ...plainFilter, hasRecentSteps: false }
    expect(ideasFor('activity', { ...noSteps, typicalDay: 'shiftWork' }).map((idea) => idea.id)).not.toContain('activity.walkAfterLunch')
    expect(ideasFor('sleep', { ...noSteps, excludeAction: 'sleep.sameBedtime' })).toHaveLength(2)
  })

  // Dr. Fatima, 31 December 2026 (PRD-002): walking, standing and garden ideas are only for someone who answered "No".
  describe.each([
    ['uses a wheelchair', true],
    ["hasn't answered the wheelchair question", null],
  ])('someone who %s', (_name, wheelchair) => {
    const offer: IdeaOffer = { ...plainOffer, wheelchair }
    const everyIdeaOf = (pillar: PillarId) => focusLibrary.filter((idea) => idea.pillar === pillar && isOfferedIdea(idea, offer)).map((idea) => idea.id)

    it('is offered no Activity idea, one Fitness idea, and no walk after a meal', () => {
      expect(everyIdeaOf('activity')).toEqual([])
      expect(everyIdeaOf('fitness')).toEqual(['fitness.strengthTwice'])
      expect(everyIdeaOf('body')).toEqual(['body.halfPlateVegetables', 'body.eatSlowly'])
    })

    it('cannot keep a focus with such an idea, and it is not shown; its row is saved for a later "No"', () => {
      for (const action of ['activity.steps', 'activity.moveEveryHour', 'fitness.chairStands', 'fitness.gardening', 'body.walkAfterMeal']) {
        const row = focusRow('2026-11-23', { action, pillar: action.split('.')[0]! as PillarId })
        expect(canCarryFocusForward(row, false, offer)).toBe(false)
        expect(isFocusShown(row, wheelchair)).toBe(false)
        expect(isFocusShown(row, false)).toBe(true)
      }
      expect(isFocusShown(focusRow('2026-11-23', { action: 'fitness.strengthTwice', pillar: 'fitness' }), wheelchair)).toBe(true)
    })
  })
})

describe('skipped week (section 12)', () => {
  it('the latest unsaved review week, for the days after it', () => {
    expect(skippedWeekFor({ today: '2026-12-01', history: historyFromSetup('sun'), onboardingDay: '2026-11-01', weeks: [] })?.weekStart).toBe('2026-11-23')
    expect(
      skippedWeekFor({ today: '2026-12-01', history: historyFromSetup('sun'), onboardingDay: '2026-11-01', weeks: [weekRow('2026-11-23', { completedAt: 't' })] }),
    ).toBeNull()
    expect(skippedWeekFor({ today: '2026-12-01', history: historyFromSetup('sun'), onboardingDay: '2026-11-28', weeks: [] })).toBeNull()
  })

  it('test 25: one unanswered question a day, each offered once', () => {
    const input = { week, weeks: [weekRow(week.weekStart, { socialDays: 3 })], asksStrength: true, asksSitting: true, asksCigarettes: false }
    const first = catchUpQuestionFor({ ...input, today: '2026-11-30', state: emptyLocalState })
    expect(first).toBe('strength')
    const offered = withCatchUpOffered(emptyLocalState, week.weekStart, '2026-11-30', 'strength')
    expect(catchUpQuestionFor({ ...input, today: '2026-11-30', state: offered })).toBe('strength')
    expect(catchUpQuestionFor({ ...input, today: '2026-12-01', state: offered })).toBe('sitting')
  })

  it('never sitting and TV for someone whose steps do not count, also when it was today\'s question before the answer', () => {
    const input = { week, weeks: [weekRow(week.weekStart, { socialDays: 3, strengthDays: 1 })], asksStrength: true, asksSitting: false, asksCigarettes: false, today: '2026-12-01' }
    expect(catchUpQuestionFor({ ...input, state: emptyLocalState })).toBeNull()
    const offered = withCatchUpOffered(emptyLocalState, week.weekStart, '2026-12-01', 'sitting')
    expect(catchUpQuestionFor({ ...input, state: offered })).toBeNull()
    expect(catchUpQuestionFor({ ...input, asksSitting: true, state: offered })).toBe('sitting')
  })
})

describe('score input mapping', () => {
  it('ages weeks from their review day and periodic answers from the day answered', () => {
    const sources = weeklyScoringSources(
      { weeks: [weekRow('2026-11-16', { sittingHours: 5 }), weekRow(week.weekStart)], periodic: [periodic('close_people', '2026-11-20', 3)] },
      sunday,
      170,
    )
    expect(sources.weeks.map((entry) => entry.ageDays)).toEqual([7, 0])
    expect(sources.periodic).toEqual([{ type: 'closePeople', ageDays: 9, value: 3 }])
    expect(sources.heightCm).toBe(170)
  })

  it.each([
    ['mon', 'sat', '2026-11-30', '2026-12-05'],
    ['mon', 'sun', '2026-11-30', '2026-12-06'],
    ['sun', 'sat', '2026-11-29', '2026-12-05'],
  ] as const)('review day from %s to %s: a week with only strength does not push out the oldest social answer', (from, to, last, next) => {
    const old = historyFromSetup(from)
    expect(nextReviewDay(withReviewDay(old, reviewDayEntryFor(old, last, to)), addDays(last, 1))).toBe(next)
    const answered = [0, 7, 14, 21].map((daysAgo) => weekRow(addDays(last, -daysAgo - 6), { socialDays: daysAgo === 21 ? 1 : 5, callShare: 0 }))
    const { weeks } = weeklyScoringSources({ weeks: [...answered, weekRow(addDays(next, -6), { strengthDays: 2 })], periodic: [] }, next, 170)
    expect(familyFriendsFromWeeks(weeks)).toEqual({ socialDaysAvg: 4, weeksAnswered: 4 })
  })
})


describe('weekly focus and the quit plan (scoring spec 9, vape quit-plan ruling 3)', () => {
  const pillar = (id: PillarId, weight: number, fraction: number, level: PillarResult['level'] = 'good'): PillarResult => ({
    id,
    weight,
    measured: true,
    earned: weight * fraction,
    available: weight,
    fraction,
    level,
    components: [],
    progress: null,
  })
  // Smoke-free has the most to gain: a former smoker in a plan after the quit date (no `quitPlan` level).
  const result = (smokeFreeLevel: PillarResult['level'] = 'good'): ScoreResult => ({
    score: 60,
    measuredCount: 3,
    totalPillars: 11,
    configVersion: '1',
    pillars: [pillar('smokeFree', 13, 0.3, smokeFreeLevel), pillar('sleep', 12, 0.5), pillar('mood', 6, 0.5)],
  })
  const order: PillarId[] = ['sleep', 'mood', 'smokeFree']

  it('suggests and offers Smoke-free without a plan', () => {
    expect(suggestedAreaFor(result(), [], null, false, plainFilter)).toBe('smokeFree')
    expect(focusAreasFor(result(), order, false, plainFilter)).toEqual(['sleep', 'mood', 'smokeFree'])
  })

  it('leaves Smoke-free out while a plan is active, in every phase, and never falls back to it', () => {
    expect(suggestedAreaFor(result(), [], 'smokeFree', true, plainFilter)).toBe('sleep')
    expect(focusAreasFor(result(), order, true, plainFilter)).toEqual(['sleep', 'mood'])
    const onlySmokeFree: ScoreResult = { ...result(), pillars: [pillar('smokeFree', 13, 0.3)] }
    expect(suggestedAreaFor(onlySmokeFree, [], 'smokeFree', true, plainFilter)).toBeNull()
  })

  describe('an existing Smoke-free focus finishes its week and is never carried on (section 8; Halimat, #167)', () => {
    const smokeFreeFocus = focusRow('2026-11-23', { pillar: 'smokeFree', action: 'smokeFree.cravingPlan', progressDays: 3 })
    const save = (choice: FocusChoice, hasActiveQuitPlan: boolean, current: FocusRecord = smokeFreeFocus) =>
      focusToSave(choice, { focusWeekStart: '2026-11-30', current, suggested: 'sleep', hasActiveQuitPlan })

    it('(a) no "Keep this week\'s focus" for a Smoke-free focus while a plan is active', () => {
      expect(canCarryFocusForward(smokeFreeFocus, true)).toBe(false)
      expect(canCarryFocusForward(smokeFreeFocus, false)).toBe(true)
      expect(canCarryFocusForward(focusRow('2026-11-23'), true)).toBe(true)
      expect(canCarryFocusForward(null, false)).toBe(false)
      expect(save({ kind: 'keep' }, true)).toBeNull()
    })

    it('(b) nothing ticked writes no row while a plan is active; without a plan it is copied as before', () => {
      expect(save({ kind: 'none' }, true)).toBeNull()
      expect(save({ kind: 'none' }, false)).toMatchObject({ weekStart: '2026-11-30', pillar: 'smokeFree', action: 'smokeFree.cravingPlan', progressDays: 0 })
      expect(save({ kind: 'none' }, true, focusRow('2026-11-23'))).toMatchObject({ pillar: 'activity', action: 'activity.walkAfterDinner' })
    })

    it('a ticked idea is still saved while a plan is active', () => {
      const idea = focusIdeaById('sleep.sameBedtime')
      if (!idea) throw new Error('missing idea')
      expect(save({ kind: 'idea', idea }, true)).toMatchObject({ pillar: 'sleep', action: 'sleep.sameBedtime' })
    })
  })

  it('leaves Smoke-free out for a current smoker (level quitPlan) with or without a plan', () => {
    expect(suggestedAreaFor(result('quitPlan'), [], null, false, plainFilter)).toBe('sleep')
    expect(focusAreasFor(result('quitPlan'), order, false, plainFilter)).toEqual(['sleep', 'mood'])
  })
})

describe('low BMI: no Body focus on any path (compliance 6.3, F3; review finding RF-02)', () => {
  const pillar = (id: PillarId, weight: number, fraction: number): PillarResult => ({
    id,
    weight,
    measured: true,
    earned: weight * fraction,
    available: weight,
    fraction,
    level: 'good',
    components: [],
    progress: null,
  })
  // Body has the most to gain, as for a BMI under 18.5 (1 of 3 points).
  const result: ScoreResult = {
    score: 60,
    measuredCount: 3,
    totalPillars: 11,
    configVersion: '1',
    pillars: [pillar('body', 12, 0.2), pillar('sleep', 12, 0.5), pillar('mood', 6, 0.5)],
  }
  const order: PillarId[] = ['sleep', 'mood', 'body']
  const offer = plainOffer
  const low = { ...offer, lowBmi: true }
  const filter = { typicalDay: null, excludeAction: null }
  const lowFilter = { ...low, ...filter }
  const bodyFocus = focusRow('2026-11-23', { pillar: 'body', action: 'body.eatSlowly', progressDays: 4 })
  const save = (choice: FocusChoice, lowBmi: boolean) =>
    focusToSave(choice, { focusWeekStart: '2026-11-30', current: bodyFocus, suggested: 'sleep', offer: lowBmi ? low : offer })

  it('picker: offers no Body idea, and Body is not in "Choose another area"', () => {
    expect(ideasFor('body', { ...low, ...filter })).toEqual([])
    expect(focusAreasFor(result, order, false, lowFilter)).toEqual(['sleep', 'mood'])
  })

  it('suggestion: never suggests Body, and never falls back to it', () => {
    expect(suggestedAreaFor(result, [], null, false, lowFilter)).toBe('sleep')
    const onlyBody: ScoreResult = { ...result, pillars: [pillar('body', 12, 0.2)] }
    expect(suggestedAreaFor(onlyBody, [], 'body', false, lowFilter)).toBeNull()
  })

  it('carry forward: a Body focus is neither kept nor copied, whatever its idea', () => {
    expect(canCarryFocusForward(bodyFocus, false, low)).toBe(false)
    expect(canCarryFocusForward(focusRow('2026-11-23', { pillar: 'body', action: 'body.retiredIdea' }), false, low)).toBe(false)
    expect(save({ kind: 'keep' }, true)).toBeNull()
    expect(save({ kind: 'none' }, true)).toBeNull()
    expect(canCarryFocusForward(focusRow('2026-11-23'), false, low)).toBe(true)
  })

  it('Dr. Fatima (b): a Body focus running this week still shows as current, but "Keep" saves nothing', () => {
    const running = focusRow('2026-11-30', { pillar: 'body', action: 'body.eatSlowly', progressDays: 2 })
    expect(currentFocusFor([running], '2026-12-03', historyFromSetup('sun'))).toEqual(running)
    expect(focusToSave({ kind: 'keep' }, { focusWeekStart: '2026-12-07', current: running, suggested: 'sleep', offer: low })).toBeNull()
  })

  it('a Body idea ticked before the BMI turned low is not saved (the offer changed while the picker was open)', () => {
    const idea = focusIdeaById('body.eatSlowly')
    if (!idea) throw new Error('missing idea')
    const options = { focusWeekStart: '2026-11-30', current: null, suggested: 'sleep' as const }
    expect(focusToSave({ kind: 'idea', idea }, { ...options, offer })).toMatchObject({ pillar: 'body', action: 'body.eatSlowly' })
    expect(focusToSave({ kind: 'idea', idea }, { ...options, offer: low })).toBeNull()
  })

  it('a normal BMI is unchanged: Body ideas, suggestion, area list and carry forward as before', () => {
    expect(ideasFor('body', { ...offer, ...filter }).map((idea) => idea.id)).toEqual(['body.halfPlateVegetables', 'body.eatSlowly', 'body.walkAfterMeal'])
    expect(suggestedAreaFor(result, [], null, false, plainFilter)).toBe('body')
    expect(focusAreasFor(result, order, false, plainFilter)).toEqual(['sleep', 'mood', 'body'])
    expect(canCarryFocusForward(bodyFocus, false, offer)).toBe(true)
    expect(save({ kind: 'none' }, false)).toMatchObject({ pillar: 'body', action: 'body.eatSlowly', progressDays: 0 })
  })
})
