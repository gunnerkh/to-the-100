import type { TranslationKey } from '@tothe100/core-i18n'
import {
  isBuilding,
  scoringConfigV1,
  type ComponentId,
  type ComponentResult,
  type PillarId,
  type PillarProgress,
  type PillarResult,
  type ScoringConfig,
  type ScoringInput,
} from '@tothe100/core-scoring'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { FocusIdea, TypicalDay } from './consts'
import type { QuitPhase, QuitProduct } from './quitPlan'
import { ideasFor, type IdeaOffer } from './weeklyReview'

// Area detail (docs/design/pillar-detail.md): which state, next step, parts and points an area shows.
// Display rules only: levels, points and progress all come from the stored ScoreResult (build note 20.2).

export type AreaState = 'loading' | 'error' | 'scoreOff' | 'quitPlan' | 'notAdded' | 'building' | 'partial' | 'full'

export type ScoreSource = { status: 'loading' } | { status: 'error' } | { status: 'noConsent' } | { status: 'ready'; pillar: PillarResult }

// Section 4.1, first true row wins. Partial and Full depend on the parts this user can add (shownParts).
export const areaStateFor = (source: ScoreSource, shown: readonly ComponentResult[]): AreaState => {
  if (source.status === 'noConsent') return 'scoreOff'
  if (source.status === 'loading' || source.status === 'error') return source.status
  const { pillar } = source
  if (pillar.level === 'quitPlan') return 'quitPlan'
  if (!pillar.measured) return isBuilding(pillar) ? 'building' : 'notAdded'
  return shown.some((part) => part.earned === null) ? 'partial' : 'full'
}

// Parts that can't be added for this user are left out (4.1): the coming-soon functional test, and WHO-5 where it
// is off for the language.
export const shownParts = (pillar: PillarResult, who5Enabled: boolean): ComponentResult[] =>
  pillar.components.filter((part) => {
    if (pillar.id === 'fitness' && part.id === 'functional') return false
    if (pillar.id === 'mood' && part.id === 'who5') return who5Enabled
    return true
  })

// Area points: half up, never decimals (section 8).
export const roundHalfUp = (value: number): number => Math.floor(value + 0.5)

// Part points by the largest remainder method, so the part lines add up exactly to the area line (section 8).
export const partPointsFor = (parts: readonly ComponentResult[]): Map<string, number> => {
  const measured = parts.filter((part): part is ComponentResult & { earned: number } => part.earned !== null)
  const total = roundHalfUp(measured.reduce((sum, part) => sum + part.earned, 0))
  const floors = measured.map((part) => ({ id: part.id as string, points: Math.floor(part.earned), rest: part.earned - Math.floor(part.earned) }))
  let left = total - floors.reduce((sum, part) => sum + part.points, 0)
  const byRest = [...floors].sort((a, b) => b.rest - a.rest)
  for (const part of byRest) {
    if (left <= 0) break
    part.points += 1
    left -= 1
  }
  return new Map(floors.map((part) => [part.id, part.points]))
}

// F3 (Dr. Fatima, 1 Dec 2026): no Body idea in a BMI band the config scores lower for being low. Read from the
// config's bands: below the lowest band with full points for the age group. No birth year: the under-65 rule.
export const isLowBmiForIdeas = (bmi: number | null | undefined, ageYears: number | null, config: ScoringConfig = scoringConfigV1): boolean => {
  if (bmi === null || bmi === undefined) return false
  const older = ageYears !== null && ageYears >= config.body.bmiOlderFromAge
  const pointsOf = (band: ScoringConfig['body']['bmiBands'][number]) => (older ? band.older : band.younger)
  const best = Math.max(...config.body.bmiBands.map(pointsOf))
  const fullFrom = Math.min(...config.body.bmiBands.filter((band) => pointsOf(band) === best).map((band) => band.from))
  return bmi < fullFrom
}

// ---- Your next step (section 5) ----------------------------------------------------------------------------

export type AreaAction = 'checkIn' | 'checkSettings' | 'addNow' | 'addReading' | 'startQuit' | 'openQuit'

export type HealthNumberId = ComponentId<'healthNumbers'>

export const healthNumberOrder: readonly HealthNumberId[] = ['bloodPressure', 'bloodSugar', 'cholesterol']

export type NextStep =
  | { kind: 'scoreOff' }
  | { kind: 'add'; lineKey: TranslationKey; params?: Record<string, string>; action: AreaAction; number?: HealthNumberId }
  | { kind: 'building'; progress: PillarProgress; action: AreaAction | null; helper: 'doneToday' | 'auto' | null }
  | { kind: 'focus'; actionKey: TranslationKey; daysDone: number; target: number }
  | { kind: 'allPoints'; points: number; addPart: AreaAction | null }
  | { kind: 'idea'; idea: FocusIdea }
  | { kind: 'info'; lineKey: TranslationKey; params?: Record<string, string | number>; action: AreaAction | null }
  | { kind: 'nothing' }

export type CurrentFocus = { pillar: PillarId; action: string; actionKey: TranslationKey | null; daysDone: number; target: number }

export type NextStepContext = {
  pillar: PillarResult
  state: AreaState
  shown: readonly ComponentResult[]
  input: ScoringInput | null
  today: CheckInAnswers | null
  // Apple Health or Health Connect sent sleep in the last 30 days.
  hasHealthSleep: boolean
  heightCm: number | null
  smokeAtHome: boolean | null
  ageYears: number | null
  wheelchair: boolean
  typicalDay: TypicalDay | null
  // focus-detail 10.3: a Health step total in the last 7 check-in days (the steps idea needs one).
  hasRecentSteps: boolean
  // Dr. Fatima 5.4: drinks on 6 or 7 of the last 7 days. "An alcohol-free day" is not offered.
  alcoholCaution: boolean
  focus: CurrentFocus | null
  // An active quit plan (quit-plan 4): its phase from the quit date and today's check-in day, never from the points.
  quitPlan?: AreaQuitPlan | null
}

// What area detail needs of an active plan. `dateLabel` is the quit date, already formatted for the language.
export type AreaQuitPlan = { phase: QuitPhase; product: QuitProduct; dateLabel: string }

// 5.1: the line and button to add an area for the first time.
const addStepFor = (id: PillarId, heightCm: number | null): NextStep => {
  switch (id) {
    case 'activity':
      return { kind: 'add', lineKey: 'pillar.activity.add', action: 'checkSettings' }
    case 'food':
    case 'alcohol':
    case 'sleep':
    case 'mood':
      return { kind: 'add', lineKey: `pillar.${id}.add`, action: 'checkIn' }
    case 'body':
      return { kind: 'add', lineKey: heightCm === null ? 'pillar.body.addWithHeight' : 'pillar.body.add', action: 'addNow' }
    case 'fitness':
    case 'familyFriends':
    case 'purpose':
    case 'smokeFree':
      return { kind: 'add', lineKey: `pillar.${id}.add`, action: 'addNow' }
    case 'healthNumbers':
      return { kind: 'add', lineKey: 'pillar.healthNumbers.addFirst', action: 'addReading', number: 'bloodPressure' }
  }
}

// Is today's input for this area still open (5.2)? Check-in areas look at today's card; weekly ones can always add.
const isTodayOpen = (id: PillarId, today: CheckInAnswers | null): boolean => {
  switch (id) {
    case 'food':
      return today?.goodGroups === null || today?.goodGroups === undefined
    case 'alcohol':
      return today?.drinks === null || today?.drinks === undefined
    case 'mood':
      return today?.mood === null || today?.mood === undefined
    case 'sleep':
      return !today?.sleepStart
    default:
      return true
  }
}

const buildingStepFor = (context: NextStepContext, progress: PillarProgress): NextStep => {
  const { pillar } = context
  if (pillar.id === 'activity' || (pillar.id === 'sleep' && context.hasHealthSleep)) {
    return { kind: 'building', progress, action: null, helper: 'auto' }
  }
  const add = addStepFor(pillar.id, context.heightCm)
  const action = add.kind === 'add' ? add.action : null
  return isTodayOpen(pillar.id, context.today) ? { kind: 'building', progress, action, helper: null } : { kind: 'building', progress, action: null, helper: 'doneToday' }
}

// Quit-plan 4 and build note 5: with a plan active the phase rows come first, for smokers and vapers, because anyone on
// day N scores as a former user and would otherwise get "rises each year".
const quitPlanStepFor = ({ phase, product, dateLabel }: AreaQuitPlan): NextStep => {
  switch (phase.kind) {
    case 'ahead':
      return { kind: 'info', lineKey: 'pillar.smokeFree.quitDate', params: { date: dateLabel }, action: 'openQuit' }
    case 'dayOne':
      return { kind: 'info', lineKey: product === 'vape' ? 'pillar.smokeFree.quitDayOneVape' : 'pillar.smokeFree.quitDayOne', action: 'openQuit' }
    case 'dayN':
      return { kind: 'info', lineKey: 'pillar.smokeFree.quitDay', params: { day: phase.day }, action: 'openQuit' }
  }
}

const smokeFreeStepFor = (context: NextStepContext): NextStep | null => {
  const status = context.input?.tobacco?.status
  if (context.quitPlan) return quitPlanStepFor(context.quitPlan)
  if (status === 'current') return { kind: 'info', lineKey: 'pillar.smokeFree.quitBody', action: 'startQuit' }
  if (status === 'vapeOnly') return { kind: 'info', lineKey: 'pillar.smokeFree.vapeQuit', action: 'startQuit' }
  // Never smoked or quit: the home idea only when someone smokes at home (F8), else rule 2 or "rises each year".
  return null
}

const offerOf = ({ wheelchair, smokeAtHome, hasRecentSteps, alcoholCaution, input, ageYears }: NextStepContext): IdeaOffer => ({
  wheelchair,
  smokeAtHome,
  hasRecentSteps,
  alcoholCaution,
  lowBmi: isLowBmiForIdeas(input?.body?.bmi, ageYears),
})

const firstIdeaFor = (context: NextStepContext): FocusIdea | null => {
  const { pillar } = context
  if (pillar.id === 'body' && isLowBmiForIdeas(context.input?.body?.bmi, context.ageYears)) return null
  if (pillar.id === 'smokeFree') {
    if (context.smokeAtHome !== true) return null
    return ideasFor('smokeFree', { ...offerOf(context), typicalDay: null, excludeAction: context.focus?.action ?? null }).find((idea) => idea.id === 'smokeFree.smokeFreeHome') ?? null
  }
  return ideasFor(pillar.id, { ...offerOf(context), typicalDay: context.typicalDay, excludeAction: context.focus?.action ?? null })[0] ?? null
}

// Health numbers (section 10): the first missing number, in order.
const healthNumbersStepFor = (context: NextStepContext): NextStep | null => {
  const missing = healthNumberOrder.find((id) => context.shown.find((part) => part.id === id)?.earned === null)
  if (!missing) return null
  if (missing === 'bloodPressure') return { kind: 'add', lineKey: 'pillar.healthNumbers.addFirst', action: 'addReading', number: missing }
  return { kind: 'add', lineKey: 'pillar.healthNumbers.addFromTest', params: { number: missing }, action: 'addReading', number: missing }
}

const measuredStepFor = (context: NextStepContext): NextStep => {
  const { pillar } = context
  if (context.focus && context.focus.pillar === pillar.id && context.focus.actionKey) {
    const { actionKey, daysDone, target } = context.focus
    return { kind: 'focus', actionKey, daysDone, target }
  }
  if (pillar.id === 'healthNumbers') {
    const missing = healthNumbersStepFor(context)
    if (missing) return missing
  }
  if (pillar.earned >= pillar.available) {
    const canAdd = context.state === 'partial' && pillar.id !== 'fitness' && pillar.id !== 'mood'
    return { kind: 'allPoints', points: pillar.available, addPart: canAdd ? addActionForArea(pillar.id) : null }
  }
  const idea = firstIdeaFor(context)
  if (idea) return { kind: 'idea', idea }
  if (pillar.id === 'smokeFree' && context.input?.tobacco?.status === 'formerSmoker') {
    return { kind: 'info', lineKey: 'pillar.smokeFree.risesEachYear', action: null }
  }
  return { kind: 'nothing' }
}

const addActionForArea = (id: PillarId): AreaAction => {
  const add = addStepFor(id, 1)
  return add.kind === 'add' ? add.action : 'addNow'
}

export const nextStepFor = (context: NextStepContext): NextStep | null => {
  const { pillar, state } = context
  if (state === 'loading' || state === 'error') return null
  if (state === 'scoreOff') return { kind: 'scoreOff' }
  if (pillar.id === 'smokeFree') {
    const smoker = smokeFreeStepFor(context)
    if (smoker) return smoker
  }
  if (state === 'notAdded') return addStepFor(pillar.id, context.heightCm)
  if (state === 'building' && pillar.progress) return buildingStepFor(context, pillar.progress)
  return measuredStepFor(context)
}

// ---- Quit plan points lines (quit-plan 4.1; pillar detail 22b-22d) ---------------------------------------------

// Smokers at level quitPlan keep K5 (no points lines: the area is 0). Vapers at level quitPlan see theirs: 3 is not
// a 0, so K5's reason doesn't apply (ruling 2.1; Malik QF4).
export const showsQuitPlanPoints = (state: AreaState, product: QuitProduct | null): boolean => state === 'quitPlan' && product === 'vape'

// The line under the weight (test ID `area.detail.pointsFromQuit`, whichever text shows). A vaper never gets a smoker
// line ("smoke-free days", ruling 4), and never `pointsPaused`.
export const quitPointsLineFor = (state: AreaState, plan: AreaQuitPlan | null): TranslationKey | null => {
  if (!plan) return state === 'quitPlan' ? 'pillar.smokeFree.pointsFromQuit' : null
  const isVaper = plan.product === 'vape'
  switch (plan.phase.kind) {
    case 'ahead':
      return isVaper ? 'pillar.smokeFree.pointsFromQuitVape' : 'pillar.smokeFree.pointsFromQuit'
    case 'dayOne':
      return isVaper ? 'pillar.smokeFree.pointsUpTomorrowVape' : 'pillar.smokeFree.pointsStartTomorrow'
    case 'dayN':
      // Back to the starting points after 3 or more slip days in 7: no banner, no message, only this line.
      if (state !== 'quitPlan') return null
      return isVaper ? 'pillar.smokeFree.pointsPausedVape' : 'pillar.smokeFree.pointsPaused'
  }
}

// ---- What counts (section 6, 9) ----------------------------------------------------------------------------

export type Message = { key: TranslationKey; params?: Record<string, string | number> }

export type PartGap = { line: Message; action: AreaAction | null }

export type Formatters = {
  integer: (value: number) => string
  decimal: (value: number) => string
  duration: (hours: number) => string
  answer: (value: boolean) => string
  closePeople: (band: string) => string
}

const keyOf = (pillar: PillarId, part: string, leaf: string): TranslationKey => `pillar.${pillar}.${part}.${leaf}` as TranslationKey

export const partNameKey = (pillar: PillarId, part: string, wheelchair: boolean): TranslationKey =>
  pillar === 'activity' && part === 'steps' && wheelchair ? 'pillar.activity.pushes.name' : keyOf(pillar, part, 'name')

// Parts with a help line (section 9). Sitting and strength reuse the weekly review helpers.
const helpKeys: Partial<Record<string, TranslationKey>> = {
  'activity.activeMinutes': 'pillar.activity.activeMinutes.help',
  'activity.sitting': 'weeklyReview.q.sittingHelper',
  'food.goodGroups': 'pillar.food.goodGroups.help',
  'food.limitFoods': 'pillar.food.limitFoods.help',
  'fitness.cardio': 'pillar.fitness.cardio.help',
  'fitness.strength': 'weeklyReview.q.strengthHelper',
  'sleep.regularity': 'pillar.sleep.regularity.help',
  'sleep.rested': 'pillar.sleep.rested.help',
  'mood.who5': 'pillar.mood.who5.help',
  'mood.practice': 'pillar.mood.practice.help',
  'purpose.purpose': 'pillar.purpose.purpose.help',
  'body.waistToHeight': 'pillar.body.waistToHeight.help',
}

export const partHelpKey = (pillar: PillarId, part: string): TranslationKey | null => helpKeys[`${pillar}.${part}`] ?? null

const present = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value)

// The status line of a measured part, from the same input the score used. Null where the screen has no value to
// quote yet (dates of weight, waist, VO2 max, WHO-5 and purpose answers are not stored with the input).
export const partStatusFor = (pillar: PillarId, part: string, input: ScoringInput | null, format: Formatters, wheelchair: boolean): Message | null => {
  if (!input) return null
  const activity = input.activity
  const food = input.food
  const sleep = input.sleep
  const family = input.familyFriends
  switch (`${pillar}.${part}`) {
    case 'activity.steps':
      if (wheelchair) return present(activity?.avgDailyPushes) ? { key: 'pillar.activity.pushes.status', params: { pushes: format.integer(activity.avgDailyPushes) } } : null
      return present(activity?.avgDailySteps) ? { key: 'pillar.activity.steps.status', params: { steps: format.integer(activity.avgDailySteps) } } : null
    case 'activity.activeMinutes':
      return present(activity?.activeMinutesWeek) ? { key: 'pillar.activity.activeMinutes.status', params: { minutes: Math.round(activity.activeMinutesWeek) } } : null
    case 'activity.sitting':
      return present(activity?.sittingHoursPerDay) ? { key: 'pillar.activity.sitting.status', params: { hours: format.decimal(activity.sittingHoursPerDay) } } : null
    case 'activity.tv':
      return present(activity?.tvHoursPerDay) ? { key: 'pillar.activity.tv.status', params: { hours: format.decimal(activity.tvHoursPerDay) } } : null
    case 'food.goodGroups':
      return food ? { key: 'pillar.food.goodGroups.status', params: { avg: format.decimal(food.avgGoodGroups), days: food.loggedDays } } : null
    case 'food.limitFoods':
      return food ? { key: 'pillar.food.limitFoods.status', params: { avg: format.decimal(food.avgLimitGroups), days: food.loggedDays } } : null
    case 'fitness.strength':
      return present(input.fitness?.strengthDaysPerWeek) ? { key: 'pillar.fitness.strength.status', params: { avg: format.decimal(input.fitness.strengthDaysPerWeek) } } : null
    case 'sleep.duration':
      return sleep ? { key: 'pillar.sleep.duration.status', params: { duration: format.duration(sleep.avgHours) } } : null
    case 'sleep.regularity':
      return present(sleep?.midpointSdMinutes) ? { key: 'pillar.sleep.regularity.status', params: { minutes: format.integer(Math.round(sleep.midpointSdMinutes / 5) * 5) } } : null
    case 'sleep.rested':
      return present(sleep?.restedAnswers) ? { key: 'pillar.sleep.rested.status', params: { count: sleep.restedAnswers } } : null
    case 'familyFriends.socialDays':
      return present(family?.socialDaysAvg) ? { key: 'pillar.familyFriends.socialDays.status', params: { avg: format.decimal(family.socialDaysAvg) } } : null
    case 'familyFriends.closePeople':
      return family?.closePeople ? { key: 'pillar.familyFriends.closePeople.status', params: { band: format.closePeople(family.closePeople) } } : null
    case 'familyFriends.groups':
      return typeof family?.inGroup === 'boolean' ? { key: 'pillar.familyFriends.groups.status', params: { answer: format.answer(family.inGroup) } } : null
    case 'alcohol.pattern':
      if (input.alcohol?.nonDrinker) return { key: 'pillar.alcohol.pattern.nonDrinker' }
      return input.alcohol ? { key: 'pillar.alcohol.pattern.status', params: { drinks: input.alcohol.totalDrinks7d, days: input.alcohol.daysAnswered } } : null
    case 'mood.trend':
      return input.mood ? { key: 'pillar.mood.trend.status', params: { count: input.mood.taps30d } } : null
    case 'mood.practice':
      return present(input.mood?.practiceDaysPerWeek) ? { key: 'pillar.mood.practice.status', params: { days: format.decimal(input.mood.practiceDaysPerWeek) } } : null
    case 'smokeFree.tobaccoStatus':
      return tobaccoStatusLine(input.tobacco)
    default:
      return null
  }
}

const tobaccoStatusLine = (tobacco: ScoringInput['tobacco']): Message | null => {
  if (!tobacco) return null
  switch (tobacco.status) {
    case 'never':
      return { key: 'pillar.smokeFree.tobaccoStatus.status.never' }
    case 'vapeOnly':
      return { key: 'pillar.smokeFree.tobaccoStatus.status.vape' }
    case 'current':
      return { key: 'pillar.smokeFree.tobaccoStatus.status.current' }
    case 'formerSmoker': {
      const years = tobacco.yearsSinceQuit ?? 0
      return years < 1
        ? { key: 'pillar.smokeFree.tobaccoStatus.status.quitUnderYear' }
        : { key: 'pillar.smokeFree.tobaccoStatus.status.quit', params: { years: Math.floor(years) } }
    }
  }
}

const notAdded = (action: AreaAction | null): PartGap => ({ line: { key: 'pillar.detail.notAddedYet' }, action })
const weeklyGap: PartGap = { line: { key: 'pillar.detail.gapWeeklyReview' }, action: null }

// The gap line for a part with no value (6.2, section 9). Never "missing", never 0.
export const partGapFor = (pillar: PillarId, part: string, heightCm: number | null): PartGap => {
  switch (`${pillar}.${part}`) {
    case 'activity.steps':
    case 'activity.activeMinutes':
      return { line: { key: 'pillar.detail.gapDevice' }, action: 'checkSettings' }
    case 'activity.sitting':
    case 'activity.tv':
    case 'familyFriends.socialDays':
    case 'mood.who5':
      return weeklyGap
    case 'fitness.cardio':
      return { line: { key: 'pillar.fitness.cardio.gap' }, action: null }
    case 'fitness.strength':
      return { line: { key: 'pillar.detail.gapWeeklyReview' }, action: 'addNow' }
    case 'sleep.duration':
      return { line: { key: 'pillar.detail.gapDevice' }, action: 'checkIn' }
    case 'sleep.regularity':
      return { line: { key: 'pillar.sleep.regularity.gap' }, action: null }
    case 'sleep.rested':
      return { line: { key: 'pillar.sleep.rested.gap' }, action: null }
    case 'food.goodGroups':
    case 'food.limitFoods':
    case 'alcohol.pattern':
    case 'mood.trend':
      return notAdded('checkIn')
    case 'mood.practice':
      // Build note 20.5: no practice picker in v1, so no link.
      return notAdded(null)
    case 'body.bmi':
      return heightCm === null ? { line: { key: 'pillar.body.bmi.gapHeight' }, action: null } : notAdded('addNow')
    default:
      return notAdded('addNow')
  }
}

// Section 8, line 5: where the area's data comes from.
export type SourceId = 'health' | 'checkIns' | 'weeklyReview' | 'answers' | 'readings'

export const sourcesFor = (pillar: PillarId): readonly SourceId[] => {
  switch (pillar) {
    case 'activity':
      return ['health', 'weeklyReview']
    case 'sleep':
      return ['health', 'checkIns']
    case 'food':
    case 'alcohol':
      return ['checkIns']
    case 'mood':
      return ['checkIns', 'weeklyReview']
    case 'fitness':
    case 'familyFriends':
      return ['weeklyReview', 'answers']
    case 'healthNumbers':
      return ['readings']
    case 'body':
    case 'smokeFree':
    case 'purpose':
      return ['answers']
  }
}
