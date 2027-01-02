import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { ComponentResult, PeriodicAnswerType, PillarId, PillarResult, ScoringInput } from '@tothe100/core-scoring'
import { computeSleepCoverage, computeStepsCoverage, createLocalDayRange, type HealthCoverageReport } from '@tothe100/platform-health'
import { noAreaAnswers } from './areasToAddTestHarness'
import { isLowBmiForIdeas } from './firstScore'
import type { QuitPhase, QuitProduct } from './quitPlan'
import { emptyAnswers, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { calculateCheckInScore } from './checkInScore'
import { checkInRecord } from './checkInTestHarness'
import { addDays, emptyAnswers as emptyCheckInAnswers, planCheckIn } from './checkInAnswers'
import {
  areaCardFor,
  areaStateFor,
  configParts,
  nextStepFor,
  partGapFor,
  partPointsFor,
  roundHalfUp,
  shownParts,
  type NextStepContext,
  type PartGapContext,
} from './areaDetail'

const part = (id: string, max: number, earned: number | null) => ({ id, max, earned }) as ComponentResult

const pillarResult = (overrides: Partial<PillarResult>): PillarResult => ({
  id: 'activity',
  weight: 15,
  measured: true,
  earned: 10,
  available: 15,
  fraction: 0.67,
  level: 'good',
  components: [part('steps', 8, 6), part('activeMinutes', 5, 3), part('sitting', 1, 0.5), part('tv', 1, 0.5)],
  progress: null,
  ...overrides,
})

const input: ScoringInput = { ageYears: 55, sex: 'female', country: 'GB', wheelchair: false }

const context = (overrides: Partial<NextStepContext>): NextStepContext => {
  const pillar = overrides.pillar ?? pillarResult({})
  const shown = overrides.shown ?? shownParts(pillar, false)
  return {
    pillar,
    state: areaStateFor({ status: 'ready', pillar }, shown),
    shown,
    input,
    card: 'none',
    answers: { ...noAreaAnswers, hasHeight: true },
    isWeekAnswered: false,
    hasUnansweredReading: false,
    savedLineKey: null,
    hasHealthSleep: false,
    smokeAtHome: false,
    lowBmi: false,
    wheelchair: false,
    typicalDay: null,
    hasRecentSteps: false,
    drinksAlcohol: true,
    canOfferAlcoholFreeDay: true,
    heldBackIdeas: [],
    focus: null,
    nextFocus: null,
    isUnread: false,
    ...overrides,
  }
}

describe('areaStateFor (pillar-detail 4.1)', () => {
  it('maps the score source and the result to one state', () => {
    expect(areaStateFor({ status: 'noConsent' }, [])).toBe('scoreOff')
    expect(areaStateFor({ status: 'loading' }, [])).toBe('loading')
    expect(areaStateFor({ status: 'error' }, [])).toBe('error')
    const smoker = pillarResult({ id: 'smokeFree', level: 'quitPlan' })
    expect(areaStateFor({ status: 'ready', pillar: smoker }, [])).toBe('quitPlan')
  })

  it('is Building only with some progress below the minimum, Not added at 0 or with no progress', () => {
    const building = pillarResult({ id: 'sleep', measured: false, level: 'notMeasured', progress: { have: 2, need: 4, unit: 'nights' } })
    const empty = pillarResult({ id: 'sleep', measured: false, level: 'notMeasured', progress: { have: 0, need: 4, unit: 'nights' } })
    const oneAnswer = pillarResult({ id: 'purpose', measured: false, level: 'notMeasured', progress: null })
    expect(areaStateFor({ status: 'ready', pillar: building }, [])).toBe('building')
    expect(areaStateFor({ status: 'ready', pillar: empty }, [])).toBe('notAdded')
    expect(areaStateFor({ status: 'ready', pillar: oneAnswer }, [])).toBe('notAdded')
  })

  it('is Partial when a part this user can add has no value, Full otherwise', () => {
    const partial = pillarResult({ components: [part('steps', 8, 6), part('activeMinutes', 5, 3), part('sitting', 1, null), part('tv', 1, null)] })
    expect(areaStateFor({ status: 'ready', pillar: partial }, shownParts(partial, false))).toBe('partial')
    expect(areaStateFor({ status: 'ready', pillar: pillarResult({}) }, shownParts(pillarResult({}), false))).toBe('full')
  })

  it('leaves out the coming-soon functional test and WHO-5 where it is off, so they never make an area Partial', () => {
    const fitness = pillarResult({ id: 'fitness', components: [part('cardio', 5, null), part('strength', 3, 3), part('functional', 2, null)] })
    expect(shownParts(fitness, false).map((entry) => entry.id)).toEqual(['strength'])
    expect(areaStateFor({ status: 'ready', pillar: fitness }, shownParts(fitness, false))).toBe('full')
    const mood = pillarResult({ id: 'mood', components: [part('trend', 3, 2), part('who5', 2, null), part('practice', 1, null)] })
    expect(shownParts(mood, false).map((entry) => entry.id)).toEqual(['trend'])
    expect(shownParts(mood, true).map((entry) => entry.id)).toEqual(['trend', 'who5'])
  })
})

describe('parts the app has no source for', () => {
  const withNoValues = (id: PillarId) => configParts(id, true).map((entry) => entry.id as string)

  it('are left out until something in the app fills them', () => {
    expect(withNoValues('activity')).toEqual(['steps', 'sitting', 'tv'])
    expect(withNoValues('fitness')).toEqual(['strength'])
    expect(withNoValues('sleep')).toEqual(['duration', 'rested'])
    expect(withNoValues('mood')).toEqual(['trend', 'who5'])
  })

  it('never make an area Partial', () => {
    const sleep = pillarResult({ id: 'sleep', components: [part('duration', 4, 4), part('regularity', 3, null), part('rested', 1, 1)] })
    expect(areaStateFor({ status: 'ready', pillar: sleep }, shownParts(sleep, false))).toBe('full')
  })

  it('still show with a value, so the part points add up to the area', () => {
    const sleep = pillarResult({ id: 'sleep', components: [part('duration', 4, 4), part('regularity', 3, 2), part('rested', 1, null)] })
    expect(shownParts(sleep, false).map((entry) => entry.id)).toEqual(['duration', 'regularity', 'rested'])
  })

  // The score of someone who has filled in everything the app has today, from the app's own code.
  it('every other part, in every area, gets a value once everything is filled in', () => {
    const today = '2026-11-30'
    const daysBack = Array.from({ length: 30 }, (_, index) => addDays(today, index - 29))
    const everyAnswer = { mood: 4, drinks: 1, goodGroups: ['vegetables' as const], limitAnswer: false, rested: 4 }
    const week = { socialDays: 4, callShare: 0, strengthDays: 2, strengthLoggedDays: null, sittingHours: 5, tvHours: 2 }
    const periodic = { who5: 80, purpose: 4, closePeople: 3, groups: 1, waist: 85, weight: 75 }
    const reading = { measuredOn: today, savedAt: `${today}T08:00:00.000Z`, inTargetRange: 'yes' as const }
    const onboarding: OnboardingAnswers = { ...emptyAnswers, profile: { ...emptyAnswers.profile, wheelchair: false }, alcohol: 'yes', tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false } }
    const now = new Date(2026, 10, 30, 15, 0)
    const days = daysBack.map((date) => ({ date, steps: 8000 }))
    const nights = daysBack.map((date) => ({ date, sessionCount: 1, asleepMinutes: 450, inBedMinutes: 480, sourceIds: [] }))
    const health: HealthCoverageReport = {
      platform: 'ios',
      generatedAt: now,
      timeZone: 'Europe/London',
      range: createLocalDayRange(30, now),
      permission: { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] },
      days,
      nights,
      stepsCoverage: computeStepsCoverage(days),
      sleepCoverage: computeSleepCoverage(nights),
      sources: { steps: [], sleep: [] },
    }
    const result = calculateCheckInScore(
      onboarding,
      daysBack.map((day) => checkInRecord(day, everyAnswer)),
      {
        now,
        country: 'GB',
        dateKeys: daysBack,
        setupDay: daysBack[0] ?? today,
        health,
        weekly: {
          weeks: [1, 8, 15].map((ageDays) => ({ ageDays, ...week })),
          periodic: Object.entries(periodic).map(([type, value]) => ({ type: type as PeriodicAnswerType, ageDays: 1, value })),
          heightCm: 175,
        },
        readings: {
          readings: (['blood_pressure', 'hba1c', 'ldl_cholesterol'] as const).map((marker) => ({ id: marker, marker, ...reading })),
          bloodSugarLeftOut: false,
        },
      },
    )
    expect(result.pillars).toHaveLength(11)
    const withoutValue = result.pillars.flatMap((pillar) => shownParts(pillar, true).flatMap(({ id, earned }) => (earned === null ? [`${pillar.id}.${id}`] : [])))
    expect(withoutValue).toEqual([])
    // Only these have no source. One that gets a value here has to come off the list in areaDetail.ts.
    const unfilled = result.pillars.flatMap((pillar) => pillar.components.flatMap(({ id, earned }) => (earned === null ? [`${pillar.id}.${id}`] : [])))
    expect(unfilled.sort()).toEqual(['activity.activeMinutes', 'fitness.cardio', 'fitness.functional', 'mood.practice', 'sleep.regularity'])
  })
})

describe('points rounding (section 8)', () => {
  it('rounds the area half up', () => {
    expect(roundHalfUp(10.5)).toBe(11)
    expect(roundHalfUp(10.49)).toBe(10)
  })

  it('splits part points by the largest remainder so they add up to the area line (test 11)', () => {
    const points = partPointsFor([part('a', 4, 3.4), part('b', 4, 3.4), part('c', 4, 3.4)])
    expect([...points.values()].reduce((sum, value) => sum + value, 0)).toBe(10)
    expect([...points.values()].sort()).toEqual([3, 3, 4])
  })

  it('skips parts without a value', () => {
    expect([...partPointsFor([part('a', 4, 2.6), part('b', 4, null)]).entries()]).toEqual([['a', 3]])
  })
})

describe('isLowBmiForIdeas (F3)', () => {
  it('uses the config bands: under 18.5 before 65, under 22 from 65, the under-65 rule with no birth year', () => {
    expect(isLowBmiForIdeas(18, 40)).toBe(true)
    expect(isLowBmiForIdeas(21, 67)).toBe(true)
    expect(isLowBmiForIdeas(21, 50)).toBe(false)
    expect(isLowBmiForIdeas(21, null)).toBe(false)
    expect(isLowBmiForIdeas(null, 40)).toBe(false)
  })

  it('edges (RF-02): 65+ band at 70, no birth year, exactly 18.5, unknown BMI at 70', () => {
    expect(isLowBmiForIdeas(21, 70)).toBe(true)
    expect(isLowBmiForIdeas(22, 70)).toBe(false)
    expect(isLowBmiForIdeas(18, null)).toBe(true)
    expect(isLowBmiForIdeas(18.5, 40)).toBe(false)
    expect(isLowBmiForIdeas(18.49, 40)).toBe(true)
    // Dr. Fatima: no height or weight is not low, on purpose (fail-open, as area detail).
    expect(isLowBmiForIdeas(null, 70)).toBe(false)
    expect(isLowBmiForIdeas(undefined, 70)).toBe(false)
  })
})

describe('nextStepFor (section 5)', () => {
  it('shows the score-off card with the score off', () => {
    expect(nextStepFor({ ...context({}), state: 'scoreOff' })).toEqual({ kind: 'scoreOff' })
  })

  it('asks Not added areas to add, with the area button', () => {
    const purpose = pillarResult({ id: 'purpose', weight: 3, measured: false, level: 'notMeasured', components: [part('purpose', 3, null)] })
    expect(nextStepFor(context({ pillar: purpose }))).toEqual({ kind: 'add', lineKey: 'pillar.purpose.add', action: 'addNow', question: 'purpose' })
    const body = pillarResult({ id: 'body', measured: false, level: 'notMeasured', components: [part('bmi', 3, null), part('waistToHeight', 3, null)] })
    expect(nextStepFor(context({ pillar: body, answers: noAreaAnswers }))).toMatchObject({ lineKey: 'pillar.body.addWithHeight', question: 'weight' })
    expect(nextStepFor(context({ pillar: body, answers: { ...noAreaAnswers, hasWeight: true } }))).toMatchObject({ lineKey: 'pillar.body.addHeight', question: 'height' })
  })

  it('offers today\'s check-in while Building, or says nothing more today once it is answered', () => {
    const food = pillarResult({ id: 'food', measured: false, level: 'notMeasured', progress: { have: 1, need: 3, unit: 'days' }, components: [] })
    expect(nextStepFor(context({ pillar: food, card: 'open' }))).toMatchObject({ kind: 'building', action: 'checkIn', helper: null })
    expect(nextStepFor(context({ pillar: food, card: 'answered' }))).toMatchObject({ kind: 'building', action: null, helper: 'doneToday' })
    const activity = pillarResult({ measured: false, level: 'notMeasured', progress: { have: 2, need: 4, unit: 'days' }, components: [] })
    expect(nextStepFor(context({ pillar: activity }))).toMatchObject({ kind: 'building', action: null, helper: 'auto' })
  })

  it('shows the focus when this area is this week\'s focus', () => {
    const focus = { pillar: 'activity' as const, action: 'activity.moveEveryHour', actionKey: 'focusIdea.activity.moveEveryHour' as const, daysDone: 3, target: 5 }
    expect(nextStepFor(context({ focus }))).toEqual({ kind: 'focus', actionKey: 'focusIdea.activity.moveEveryHour', daysDone: 3, target: 5 })
  })

  // RF-262.
  it("shows next week's focus, before this week's in the same area and before all points", () => {
    const nextFocus = { pillar: 'activity' as const, actionKey: 'focusIdea.activity.walkAfterLunch' as const }
    const focus = { pillar: 'activity' as const, action: 'activity.moveEveryHour', actionKey: 'focusIdea.activity.moveEveryHour' as const, daysDone: 3, target: 5 }
    const shown = { kind: 'nextFocus', actionKey: 'focusIdea.activity.walkAfterLunch' }
    const full = pillarResult({ earned: 15, available: 15, components: [part('steps', 8, 8), part('activeMinutes', 5, 5), part('sitting', 1, 1), part('tv', 1, 1)] })
    expect(nextStepFor(context({ nextFocus }))).toEqual(shown)
    expect(nextStepFor(context({ nextFocus, focus }))).toEqual(shown)
    expect(nextStepFor(context({ nextFocus, pillar: full }))).toEqual(shown)
  })

  it("next week's focus changes nothing for another area, nor for one that is building, not added or with the score off", () => {
    const nextFocus = { pillar: 'activity' as const, actionKey: 'focusIdea.activity.walkAfterLunch' as const }
    expect(nextStepFor(context({ nextFocus: { ...nextFocus, pillar: 'sleep' } }))).toMatchObject({ kind: 'idea' })
    const building = pillarResult({ measured: false, level: 'notMeasured', progress: { have: 2, need: 4, unit: 'days' }, components: [] })
    expect(nextStepFor(context({ nextFocus, pillar: building }))).toMatchObject({ kind: 'building' })
    expect(nextStepFor(context({ nextFocus: { ...nextFocus, pillar: 'purpose' }, pillar: pillarResult({ id: 'purpose', weight: 3, measured: false, level: 'notMeasured', components: [part('purpose', 3, null)] }) }))).toMatchObject({ kind: 'add' })
    expect(nextStepFor({ ...context({ nextFocus }), state: 'scoreOff' })).toEqual({ kind: 'scoreOff' })
  })

  it('says all points when the area has them, and otherwise offers the first fitting idea', () => {
    const full = pillarResult({ earned: 15, available: 15, components: [part('steps', 8, 8), part('activeMinutes', 5, 5), part('sitting', 1, 1), part('tv', 1, 1)] })
    expect(nextStepFor(context({ pillar: full }))).toEqual({ kind: 'allPoints', points: 15 })
    expect(nextStepFor(context({}))).toMatchObject({ kind: 'idea', idea: { id: 'activity.walkAfterDinner' } })
  })

  it.each([true, null])('Activity without "No" to the wheelchair question is "not measured", with no next step (answer %s)', (wheelchair) => {
    const activity = pillarResult({ measured: false, level: 'notMeasured', progress: null, components: [part('steps', 8, null)] })
    expect(areaStateFor({ status: 'ready', pillar: activity }, activity.components)).toBe('notMeasured')
    expect(nextStepFor(context({ pillar: activity, state: 'notMeasured', wheelchair }))).toBeNull()
    expect(nextStepFor(context({ wheelchair }))).toEqual({ kind: 'nothing' })
  })

  it('Dr. Fatima 5.4: while the alcohol-free day may not be offered, the Alcohol next step is the smaller glass', () => {
    const alcohol = pillarResult({ id: 'alcohol', weight: 6, earned: 2, available: 6, components: [part('drinksPerWeek', 6, 2)] })
    expect(nextStepFor(context({ pillar: alcohol }))).toMatchObject({ kind: 'idea', idea: { id: 'alcohol.oneMoreFreeDay' } })
    expect(nextStepFor(context({ pillar: alcohol, canOfferAlcoholFreeDay: false }))).toMatchObject({ kind: 'idea', idea: { id: 'alcohol.smallerGlass' } })
    // RF-146, test 8.
    expect(nextStepFor(context({ pillar: alcohol, drinksAlcohol: false }))).toEqual({ kind: 'nothing' })
  })

  it('focus-detail 10.3: the steps idea only with a recent step total', () => {
    const lowSteps = pillarResult({ components: [part('steps', 8, 2), part('activeMinutes', 5, 3), part('sitting', 1, 0.5), part('tv', 1, 0.5)] })
    const ideas = (hasRecentSteps: boolean) => nextStepFor(context({ pillar: lowSteps, hasRecentSteps, focus: { pillar: 'activity', action: 'activity.walkAfterDinner', actionKey: null, daysDone: 0, target: 5 } }))
    expect(ideas(false)).not.toMatchObject({ idea: { id: 'activity.steps' } })
  })

  it('offers no Body idea in a low BMI band (F3)', () => {
    const body = pillarResult({ id: 'body', weight: 6, earned: 3, available: 6, components: [part('bmi', 3, 1), part('waistToHeight', 3, 2)] })
    const thin = { ...input, body: { bmi: 18 } }
    expect(nextStepFor(context({ pillar: body, input: thin, lowBmi: true }))).toEqual({ kind: 'nothing' })
  })

  it('Smoke-free: a quit plan for smokers and vapers, the home idea only when someone smokes at home', () => {
    const smokeFree = (status: NonNullable<ScoringInput['tobacco']>['status'], earned: number) =>
      pillarResult({ id: 'smokeFree', weight: 13, earned, available: 13, level: status === 'current' ? 'quitPlan' : 'good', components: [part('tobaccoStatus', 13, earned)] })
    const tobacco = (status: NonNullable<ScoringInput['tobacco']>['status']) => ({ ...input, tobacco: { status, smokingAtHome: false, yearsSinceQuit: 3 } })

    expect(nextStepFor(context({ pillar: smokeFree('current', 0), input: tobacco('current') }))).toEqual({ kind: 'info', lineKey: 'pillar.smokeFree.quitBody', action: 'startQuit' })
    // A plan is active (quit-plan 4): the phase rows and "Open your quit plan", never "Start a quit plan".
    const plan = (phase: QuitPhase, product: QuitProduct = 'smoke') => ({ phase, product, dateLabel: 'Friday 4 December' })
    expect(nextStepFor(context({ pillar: smokeFree('current', 0), input: tobacco('current'), quitPlan: plan({ kind: 'ahead', day: 0 }) }))).toEqual({
      kind: 'info',
      lineKey: 'pillar.smokeFree.quitDate',
      params: { date: 'Friday 4 December' },
      action: 'openQuit',
    })
    expect(nextStepFor(context({ pillar: smokeFree('current', 0), input: tobacco('current'), quitPlan: plan({ kind: 'dayOne', day: 1 }) }))).toEqual({ kind: 'info', lineKey: 'pillar.smokeFree.quitDayOne', action: 'openQuit' })
    expect(nextStepFor(context({ pillar: smokeFree('vapeOnly', 3), input: tobacco('vapeOnly'), quitPlan: plan({ kind: 'dayOne', day: 1 }, 'vape') }))).toEqual({ kind: 'info', lineKey: 'pillar.smokeFree.quitDayOneVape', action: 'openQuit' })
    // Day N scores as a former user, but the plan's row wins over "rises each year".
    expect(nextStepFor(context({ pillar: smokeFree('formerSmoker', 6), input: tobacco('formerSmoker'), quitPlan: plan({ kind: 'dayN', day: 12 }) }))).toEqual({
      kind: 'info',
      lineKey: 'pillar.smokeFree.quitDay',
      params: { day: 12 },
      action: 'openQuit',
    })
    expect(nextStepFor(context({ pillar: smokeFree('vapeOnly', 3), input: tobacco('vapeOnly') }))).toEqual({ kind: 'info', lineKey: 'pillar.smokeFree.vapeQuit', action: 'startQuit' })
    expect(nextStepFor(context({ pillar: smokeFree('never', 12), input: tobacco('never'), smokeAtHome: true }))).toMatchObject({ kind: 'idea', idea: { id: 'smokeFree.smokeFreeHome', targetDays: 1 } })
    expect(nextStepFor(context({ pillar: smokeFree('formerSmoker', 9), input: tobacco('formerSmoker') }))).toEqual({ kind: 'info', lineKey: 'pillar.smokeFree.risesEachYear', action: null })
  })

  it('Health numbers asks for the first missing number', () => {
    const numbers = pillarResult({ id: 'healthNumbers', weight: 10, earned: 3, available: 4, components: [part('bloodPressure', 4, 3), part('bloodSugar', 3, null), part('cholesterol', 3, null)] })
    expect(nextStepFor(context({ pillar: numbers }))).toMatchObject({ kind: 'add', lineKey: 'pillar.healthNumbers.addFromTest', number: 'bloodSugar' })
  })

  it('Health numbers with nothing to add: all points only when all three count, else no card; a focus still shows', () => {
    const numbers = (bloodPressure: number | null, available: number) =>
      pillarResult({ id: 'healthNumbers', weight: 10, earned: available, available, components: [part('bloodPressure', 4, bloodPressure), part('bloodSugar', 3, 3), part('cholesterol', 3, 3)] })
    const yes = { measuredDaysAgo: 5, inTargetRange: 'yes' } as const
    const withNo: ScoringInput = { ...input, healthNumbers: { bloodPressure: { measuredDaysAgo: 2, inTargetRange: 'no' }, bloodSugar: yes, cholesterol: yes } }
    expect(nextStepFor(context({ pillar: numbers(4, 10) }))).toEqual({ kind: 'allPoints', points: 10 })
    expect(nextStepFor(context({ pillar: numbers(null, 6), input: withNo }))).toBeNull()
    const focus: NextStepContext['focus'] = { pillar: 'healthNumbers', action: 'x', actionKey: 'focusIdea.activity.walkAfterDinner', daysDone: 1, target: 5 }
    expect(nextStepFor(context({ pillar: numbers(null, 6), input: withNo, focus }))).toMatchObject({ kind: 'focus' })
  })

  it('Health numbers with blood sugar left out and the others counting: no card', () => {
    const numbers = pillarResult({ id: 'healthNumbers', weight: 10, earned: 7, available: 7, components: [part('bloodPressure', 4, 4), part('bloodSugar', 3, null), part('cholesterol', 3, 3)] })
    expect(nextStepFor(context({ pillar: numbers, input: { ...input, healthNumbers: { bloodSugarLeftOut: true } } }))).toBeNull()
  })
})

describe('areaCardFor: what the check-in asks now (RF-208)', () => {
  const day = '2026-12-02'
  const at = (hours: number) => new Date(2026, 11, 2, hours, 0)
  const answered = (patch: Partial<CheckInAnswers>) => (asked: string) => (asked === day ? { ...emptyCheckInAnswers, day, ...patch } : null)
  const yesterdayAnswered = (asked: string) => (asked === '2026-12-01' ? { ...emptyCheckInAnswers, day: asked, drinks: 0, goodGroups: ['fruit'], limitAnswer: false } : null)
  const cardAt = (hours: number, pillar: 'food' | 'alcohol' | 'sleep' | 'mood' | 'activity', answersFor: (asked: string) => CheckInAnswers | null = yesterdayAnswered) => {
    const plan = planCheckIn({ now: at(hours), answersFor, asksSleep: true, asksDrinksOn: () => true, hasScoreConsent: true, quitDate: null, extrasTurnedOn: false, onboardingDay: '2026-11-20' })
    return areaCardFor(pillar, plan, answersFor)
  }

  it('at 08:00 with yesterday answered Food and Drinks come back at 12:00; Sleep and Mood are open', () => {
    expect(cardAt(8, 'food')).toBe('later')
    expect(cardAt(8, 'alcohol')).toBe('later')
    expect(cardAt(8, 'sleep')).toBe('open')
    expect(cardAt(8, 'mood')).toBe('open')
  })

  it('at 08:00 a number from a log can still be corrected, but the question of today comes at 12:00 (RF-212)', () => {
    const logged = (asked: string) => (asked === '2026-12-01' ? { ...emptyCheckInAnswers, drinks: 2, drinksFromLog: true as const } : null)
    expect(cardAt(8, 'alcohol', logged)).toBe('later')
  })

  it('at 08:00 with a log for yesterday and a drinks answer for today: nothing more to do today (RF-212)', () => {
    const logged = (asked: string) => ({ ...emptyCheckInAnswers, drinks: 1, ...(asked === day ? {} : { drinksFromLog: true as const }) })
    expect(cardAt(8, 'alcohol', logged)).toBe('answered')
  })

  it('at 08:00 with yesterday not answered they are open, for yesterday', () => {
    expect(cardAt(8, 'food', () => null)).toBe('open')
    expect(cardAt(8, 'alcohol', () => null)).toBe('open')
  })

  it('at 12:00 Food and Drinks are open', () => {
    expect(cardAt(12, 'food')).toBe('open')
    expect(cardAt(12, 'alcohol')).toBe('open')
  })

  it('answered today: nothing more; an area the check-in does not ask for: none', () => {
    expect(cardAt(15, 'mood', answered({ mood: 4 }))).toBe('answered')
    expect(cardAt(15, 'activity')).toBe('none')
  })
})

describe('nextStepFor: the check-in areas follow the open card (5.2, RF-208)', () => {
  const food = (have: number) => pillarResult({ id: 'food', measured: false, level: 'notMeasured', progress: { have, need: 3, unit: 'days' }, components: [] })

  it.each([
    ['open', 'checkIn', null],
    ['later', null, 'later'],
    ['answered', null, 'doneToday'],
    ['none', null, null],
  ] as const)('card %s: action %s, helper %s, both Building and Not added', (card, action, helper) => {
    expect(nextStepFor(context({ pillar: food(1), card }))).toMatchObject({ kind: 'building', action, helper })
    expect(nextStepFor(context({ pillar: food(0), card }))).toMatchObject({ kind: 'add', lineKey: 'pillar.food.add', action, helper })
  })

  it('Fitness: "Add now" until the question of this week is answered', () => {
    const fitness = pillarResult({ id: 'fitness', measured: false, level: 'notMeasured', progress: { have: 1, need: 2, unit: 'weeks' }, components: [] })
    expect(nextStepFor(context({ pillar: fitness }))).toMatchObject({ kind: 'building', action: 'addNow', question: 'strength', helper: null })
    expect(nextStepFor(context({ pillar: fitness, isWeekAnswered: true }))).toMatchObject({ kind: 'building', action: null, helper: 'weekly' })
  })

  it('Alcohol: the question while it is skipped, the check-in once it is answered', () => {
    const alcohol = pillarResult({ id: 'alcohol', measured: false, level: 'notMeasured', progress: { have: 0, need: 4, unit: 'days' }, components: [] })
    expect(nextStepFor(context({ pillar: alcohol, card: 'none' }))).toMatchObject({ lineKey: 'pillar.alcohol.addQuestion', action: 'addNow', question: 'alcohol' })
    expect(nextStepFor(context({ pillar: alcohol, card: 'open', answers: { ...noAreaAnswers, alcohol: 'yes' } }))).toMatchObject({ lineKey: 'pillar.alcohol.add', action: 'checkIn' })
  })

  it('something saved that does not count yet: only its line, before any other step', () => {
    expect(nextStepFor(context({ pillar: food(1), card: 'open', savedLineKey: 'pillar.alcohol.updatesItself' }))).toEqual({ kind: 'saved', lineKey: 'pillar.alcohol.updatesItself' })
  })
})

describe('no next step while an answer inside a measured area could not be read (RF-216)', () => {
  const body = (bmi: number, waist: number | null) => pillarResult({ id: 'body', earned: 6, available: 6, components: [part('bmi', 3, bmi), part('waistToHeight', 3, waist)] })
  const familyFriends = pillarResult({ id: 'familyFriends', components: [part('socialDays', 4, 2), part('closePeople', 4, 3), part('groups', 2, null)] })

  it.each([
    ['all points', body(3, null)],
    ['an idea', familyFriends],
  ])('%s: none, and as before once it is read', (_name, pillar) => {
    expect(nextStepFor(context({ pillar, isUnread: true }))).toBeNull()
    expect(nextStepFor(context({ pillar }))).not.toBeNull()
  })

  it('"nothing to change" goes too', () => {
    const lowBody = { ...body(1, null), earned: 1 }
    expect(nextStepFor(context({ pillar: lowBody, lowBmi: true }))).toEqual({ kind: 'nothing' })
    expect(nextStepFor(context({ pillar: lowBody, lowBmi: true, isUnread: true }))).toBeNull()
  })

  it("a focus for this area still shows, this week's or tomorrow's", () => {
    const focus = { pillar: 'familyFriends' as const, action: 'familyFriends.callSomeone', actionKey: 'focusIdea.familyFriends.callSomeone' as const, daysDone: 1, target: 3 }
    expect(nextStepFor(context({ pillar: familyFriends, isUnread: true, focus }))).toMatchObject({ kind: 'focus', daysDone: 1 })
    expect(nextStepFor(context({ pillar: familyFriends, isUnread: true, nextFocus: { pillar: 'familyFriends', actionKey: focus.actionKey } }))).toMatchObject({ kind: 'nextFocus' })
  })

  it('an area whose parts that ask for an answer all have one keeps its step', () => {
    const purpose = pillarResult({ id: 'purpose', earned: 5, available: 5, components: [part('purpose', 5, 5)] })
    expect(nextStepFor(context({ pillar: purpose, isUnread: true }))).toEqual({ kind: 'allPoints', points: 5 })
  })
})

describe('partGapFor (6.2)', () => {
  const gapContext: PartGapContext = { card: 'none', answers: noAreaAnswers, isWeekAnswered: false, savedLineKey: null, isAreaBuilding: false, isUnread: false }
  const notAdded = { key: 'pillar.detail.notAddedYet' }

  it('never says missing: device, weekly review or not added, with the right link', () => {
    expect(partGapFor('activity', 'steps', gapContext)).toEqual({ line: { key: 'pillar.detail.gapDevice' }, action: 'checkSettings' })
    expect(partGapFor('activity', 'sitting', gapContext)).toEqual({ line: { key: 'pillar.detail.gapWeeklyReview' }, action: null })
    expect(partGapFor('fitness', 'cardio', gapContext)).toEqual({ line: { key: 'pillar.fitness.cardio.gap' }, action: null })
    expect(partGapFor('mood', 'practice', gapContext)).toEqual({ line: notAdded, action: null })
  })

  it.each([
    ['familyFriends', 'closePeople', 'closePeople'],
    ['familyFriends', 'groups', 'groups'],
    ['purpose', 'purpose', 'purpose'],
    ['body', 'bmi', 'weight'],
    ['body', 'waistToHeight', 'waist'],
    ['smokeFree', 'tobaccoStatus', 'tobacco'],
    ['alcohol', 'pattern', 'alcohol'],
  ] as const)('"Add" on %s.%s asks %s', (pillar, part, question) => {
    expect(partGapFor(pillar, part, gapContext)).toEqual({ line: notAdded, action: 'addNow', question })
  })

  it('answers that could not be read: no line and no "Add" for a part that asks a question, the others as they were (RF-216)', () => {
    const unread = { ...gapContext, isUnread: true }
    for (const [pillar, part] of [['body', 'waistToHeight'], ['familyFriends', 'groups'], ['fitness', 'strength']] as const) {
      expect(partGapFor(pillar, part, unread)).toEqual({ line: 'unread', action: null })
    }
    for (const [pillar, part] of [['familyFriends', 'socialDays'], ['fitness', 'cardio']] as const) {
      expect(partGapFor(pillar, part, unread)).toEqual(partGapFor(pillar, part, gapContext))
    }
  })

  it('asks the height when only that is missing', () => {
    const answers = { ...noAreaAnswers, hasWeight: true, hasWaist: true }
    expect(partGapFor('body', 'bmi', { ...gapContext, answers })).toMatchObject({ question: 'height' })
    expect(partGapFor('body', 'waistToHeight', { ...gapContext, answers })).toMatchObject({ question: 'height' })
  })

  it('an answer that no longer counts says when it was added', () => {
    const answers = { ...noAreaAnswers, hasHeight: true, expiredOn: { weight: '2026-06-01' } }
    expect(partGapFor('body', 'bmi', { ...gapContext, answers })).toEqual({ line: { expiredOn: '2026-06-01' }, action: 'addNow', question: 'weight' })
  })

  it('strength: a link only until this week is answered; the check-in only while its card is open', () => {
    expect(partGapFor('fitness', 'strength', gapContext)).toMatchObject({ action: 'addNow', question: 'strength' })
    expect(partGapFor('fitness', 'strength', { ...gapContext, isWeekAnswered: true })).toMatchObject({ action: null })
    expect(partGapFor('food', 'goodGroups', gapContext).action).toBeNull()
    expect(partGapFor('food', 'goodGroups', { ...gapContext, card: 'open' }).action).toBe('checkIn')
  })

  it('Building: the parts the daily check-in fills say so, without a link; the others stay', () => {
    const building = { ...gapContext, card: 'open' as const, isAreaBuilding: true, answers: { ...noAreaAnswers, alcohol: 'yes' as const } }
    const checkInLine = { line: { key: 'pillar.detail.gapCheckIn' }, action: null }
    expect(partGapFor('food', 'goodGroups', building)).toEqual(checkInLine)
    expect(partGapFor('food', 'limitFoods', building)).toEqual(checkInLine)
    expect(partGapFor('alcohol', 'pattern', building)).toEqual(checkInLine)
    expect(partGapFor('mood', 'trend', building)).toEqual(checkInLine)
    for (const [pillar, part] of [['mood', 'practice'], ['mood', 'who5'], ['sleep', 'duration'], ['sleep', 'rested'], ['fitness', 'strength'], ['activity', 'steps']] as const) {
      expect(partGapFor(pillar, part, building)).toEqual(partGapFor(pillar, part, { ...building, isAreaBuilding: false }))
    }
    expect(partGapFor('alcohol', 'pattern', { ...building, savedLineKey: 'pillar.alcohol.updatesItself' })).toEqual({ line: { key: 'pillar.detail.savedNotMeasured' }, action: null })
  })
})
