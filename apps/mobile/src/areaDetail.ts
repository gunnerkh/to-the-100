import type { TranslationKey } from '@tothe100/core-i18n'
import {
  isBuilding,
  type ComponentId,
  type ComponentResult,
  type HealthNumberInput,
  type PillarId,
  type PillarProgress,
  type PillarResult,
  type ScoringInput,
  currentScoringConfig,
} from '@tothe100/core-scoring'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import { entryFor, isActivityWithoutSteps, type AreaAnswers, type EntryQuestion } from './areasToAdd'
import { isCardAnswered, type CheckInCardId, type CheckInPlan } from './checkInAnswers'
import type { FocusIdea, TypicalDay } from './consts'
import type { QuitPhase, QuitProduct } from './quitPlan'
import { firstIdeaForArea, type IdeaOffer } from './weeklyReview'

// Area detail (docs/design/pillar-detail.md): which state, next step, parts and points an area shows.
// Display rules only: levels, points and progress all come from the stored ScoreResult (build note 20.2).

// `notMeasured`: Activity while steps don't count for this person (4.4).
export type AreaState = 'loading' | 'error' | 'scoreOff' | 'quitPlan' | 'notMeasured' | 'notAdded' | 'building' | 'partial' | 'full'

export type ScoreSource = { status: 'loading' } | { status: 'error' } | { status: 'noConsent' } | { status: 'ready'; pillar: PillarResult }

// Section 4.1, first true row wins. Partial and Full depend on the parts this user can add (shownParts).
export const areaStateFor = (source: ScoreSource, shown: readonly ComponentResult[]): AreaState => {
  if (source.status === 'noConsent') return 'scoreOff'
  if (source.status === 'loading' || source.status === 'error') return source.status
  const { pillar } = source
  if (pillar.level === 'quitPlan') return 'quitPlan'
  if (isActivityWithoutSteps(pillar)) return 'notMeasured'
  if (!pillar.measured) return isBuilding(pillar) ? 'building' : 'notAdded'
  return shown.some((part) => part.earned === null) ? 'partial' : 'full'
}

// Nothing in the app can fill these parts yet, so no page may say where they come from. Take a name off the list in the
// change that brings its source.
const partsWithoutSource: readonly string[] = [
  // Active minutes from recorded workouts: the rules are there (scoring spec 6.1), the reading comes with the next step of 2a.
  'activity.activeMinutes',
  // VO2 max from Apple Health or Health Connect.
  'fitness.cardio',
  // The functional test (coming soon).
  'fitness.functional',
  // How much the time asleep moves from night to night (`midpointSdMinutes`).
  'sleep.regularity',
  // A way to choose and log a practice.
  'mood.practice',
]

// Parts that can't be added for this user are left out (4.1): those without a source, and WHO-5 where it is off for the
// language. A part that already has points always has a source, and stays, so the part points add up to the area.
const canShowPart = (pillar: PillarId, { id: part, earned }: ComponentResult, who5Enabled: boolean): boolean => {
  if (partsWithoutSource.includes(`${pillar}.${part}`)) return earned !== null
  if (pillar === 'mood' && part === 'who5') return who5Enabled
  return true
}

export const shownParts = (pillar: PillarResult, who5Enabled: boolean): ComponentResult[] =>
  pillar.components.filter((part) => canShowPart(pillar.id, part, who5Enabled))

// With the score off there is no result, so What counts lists the parts from the scoring config, none earned (4.2).
export const configParts = (pillar: PillarId, who5Enabled: boolean): ComponentResult[] =>
  Object.entries(currentScoringConfig.components[pillar])
    .map(([id, max]) => ({ id, max, earned: null }) as ComponentResult)
    .filter((part) => canShowPart(pillar, part, who5Enabled))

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

// ---- Your next step (section 5) ----------------------------------------------------------------------------

export type AreaAction = 'checkIn' | 'checkSettings' | 'addNow' | 'addReading' | 'startQuit' | 'openQuit'

export type HealthNumberId = ComponentId<'healthNumbers'>

export const healthNumberOrder: readonly HealthNumberId[] = ['bloodPressure', 'bloodSugar', 'cholesterol']

export type NextStep =
  | { kind: 'scoreOff' }
  // The score is off only while a "yes" waits for a new answer or an app update (RF-156).
  | { kind: 'scorePaused' }
  // `question`: what "Add now" asks.
  | { kind: 'add'; lineKey: TranslationKey; params?: Record<string, string>; action: AreaAction | null; question?: EntryQuestion; number?: HealthNumberId; helper?: CheckInHelper }
  | { kind: 'building'; progress: PillarProgress; action: AreaAction | null; question?: EntryQuestion; helper: CheckInHelper | 'auto' | 'weekly' }
  // Something is saved, but the area isn't measured right now: this line alone, no button and no helper (5.2).
  | { kind: 'saved'; lineKey: TranslationKey }
  | { kind: 'focus'; actionKey: TranslationKey; daysDone: number; target: number }
  // Chosen for next week already; it starts tomorrow (RF-262).
  | { kind: 'nextFocus'; actionKey: TranslationKey }
  | { kind: 'allPoints'; points: number }
  | { kind: 'idea'; idea: FocusIdea }
  | { kind: 'info'; lineKey: TranslationKey; params?: Record<string, string | number>; action: AreaAction | null }
  | { kind: 'nothing' }

// Why the check-in has nothing to ask for the area right now. `later`: its question comes back at 12:00.
export type CheckInHelper = 'doneToday' | 'later' | null

// The area's card in the check-in, opened now. `none`: the check-in doesn't ask for it.
export type AreaCard = 'open' | 'answered' | 'later' | 'none'

const cardOf: Partial<Record<PillarId, CheckInCardId>> = { food: 'food', alcohol: 'drinks', sleep: 'sleep', mood: 'mood' }

/** From the check-in's own plan, never from the clock again (RF-208). */
export const areaCardFor = (pillar: PillarId, plan: CheckInPlan, answersFor: (day: string) => CheckInAnswers | null): AreaCard => {
  const card = cardOf[pillar]
  if (!card) return 'none'
  const planned = plan.cards.find((entry) => entry.card === card)
  // Yesterday's drinks from a log can still be corrected (RF-212), but today's question isn't answered by them.
  if (planned && isCardAnswered(card, answersFor(planned.day))) return planned.isYesterday ? 'later' : 'answered'
  if (planned) return 'open'
  if (isCardAnswered(card, answersFor(plan.checkInDay))) return 'answered'
  return plan.isMorning && (card === 'food' || card === 'drinks') ? 'later' : 'none'
}

export type CurrentFocus = { pillar: PillarId; action: string; actionKey: TranslationKey | null; daysDone: number; target: number }

export type NextFocus = { pillar: PillarId; actionKey: TranslationKey }

export type NextStepContext = {
  pillar: PillarResult
  state: AreaState
  shown: readonly ComponentResult[]
  input: ScoringInput | null
  card: AreaCard
  answers: AreaAnswers
  // The area's question of the current review week (strength days, days with a real conversation) has an answer.
  isWeekAnswered: boolean
  // A blood pressure from the health app without an answer, from the last 12 months: nothing to add (pillar-detail 10).
  hasUnansweredReading: boolean
  // `savedLineFor`: something is saved, but it doesn't measure the area right now.
  savedLineKey: TranslationKey | null
  // Apple Health or Health Connect sent sleep in the last 30 days.
  hasHealthSleep: boolean
  smokeAtHome: boolean | null
  // The low-weight protection (`hasLowWeight`), as in `IdeaOffer`.
  lowBmi: boolean
  wheelchair: boolean | null
  typicalDay: TypicalDay | null
  // focus-detail 10.3: a Health step total in the last 7 check-in days (the steps idea needs one).
  hasRecentSteps: boolean
  // RF-146, as in `IdeaOffer`.
  drinksAlcohol: boolean
  canOfferAlcoholFreeDay: boolean
  // Weekly review 8.1: one-off ideas counted in this focus week or the 4 before it are not offered again yet.
  heldBackIdeas: readonly string[]
  focus: CurrentFocus | null
  // Next week's focus, when it starts tomorrow and is shown to this person.
  nextFocus: NextFocus | null
  /** What is saved for the area couldn't be read: a part it asks for may have an answer. */
  isUnread: boolean
  // An active quit plan (quit-plan 4): its phase from the quit date and today's check-in day, never from the points.
  quitPlan?: AreaQuitPlan | null
}

// What area detail needs of an active plan. `dateLabel` is the quit date, already formatted for the language.
export type AreaQuitPlan = { phase: QuitPhase; product: QuitProduct; dateLabel: string }

const checkInStep = (card: AreaCard): { action: AreaAction | null; helper: CheckInHelper } => {
  if (card === 'open') return { action: 'checkIn', helper: null }
  return { action: null, helper: card === 'answered' ? 'doneToday' : card === 'later' ? 'later' : null }
}

// 5.1: the line and button to add an area for the first time.
const addStepFor = (id: PillarId, { answers, card }: NextStepContext): NextStep => {
  const entry = entryFor(id, answers)
  if (entry) return { kind: 'add', lineKey: entry.lineKey, action: 'addNow', question: entry.question }
  switch (id) {
    case 'food':
    case 'alcohol':
    case 'sleep':
    case 'mood':
      return { kind: 'add', lineKey: `pillar.${id}.add`, ...checkInStep(card) }
    case 'healthNumbers':
      return { kind: 'add', lineKey: 'pillar.healthNumbers.addFirst', action: 'addReading', number: 'bloodPressure' }
    default:
      return { kind: 'add', lineKey: 'pillar.activity.add', action: 'checkSettings' }
  }
}

// 5.2.
const buildingStepFor = (context: NextStepContext, progress: PillarProgress): NextStep => {
  const { pillar, answers, card, hasHealthSleep, isWeekAnswered } = context
  if (pillar.id === 'activity' || (pillar.id === 'sleep' && hasHealthSleep)) {
    return { kind: 'building', progress, action: null, helper: 'auto' }
  }
  if (isWeekAnswered) return { kind: 'building', progress, action: null, helper: 'weekly' }
  const entry = entryFor(pillar.id, answers)
  if (entry) return { kind: 'building', progress, action: 'addNow', question: entry.question, helper: null }
  return { kind: 'building', progress, ...checkInStep(card) }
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

const offerOf = ({ wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, canOfferAlcoholFreeDay, heldBackIdeas, input, lowBmi }: NextStepContext): IdeaOffer => ({
  wheelchair,
  smokeAtHome,
  hasRecentSteps,
  drinksAlcohol,
  canOfferAlcoholFreeDay,
  lowBmi,
  tobaccoStatus: input?.tobacco?.status ?? null,
  heldBackIdeas,
})

// The same first idea as onboarding screen 8 (`firstIdeaForArea`, RF-33).
const firstIdeaFor = (context: NextStepContext): FocusIdea | null =>
  firstIdeaForArea(context.pillar.id, { ...offerOf(context), typicalDay: context.typicalDay, excludeAction: context.focus?.action ?? null })

/**
 * The reading that decides a number's part, when it is from the last 12 months; it counts only with "Yes". Null for one
 * left out of the score.
 */
export const currentReadingFor = (id: HealthNumberId, input: ScoringInput | null): HealthNumberInput | null => {
  const reading = input?.healthNumbers?.[id] ?? null
  return reading !== null && reading.measuredDaysAgo <= currentScoringConfig.healthNumbers.validDays ? reading : null
}

// Health numbers (section 10): the first missing number, in order. Not one with a saved reading that doesn't count, nor
// blood sugar left out of the score: there is nothing to add.
const healthNumbersStepFor = ({ input, shown, hasUnansweredReading }: NextStepContext): NextStep | null => {
  const isLeftOut = (id: HealthNumberId) => id === 'bloodSugar' && input?.healthNumbers?.bloodSugarLeftOut === true
  const isSaved = (id: HealthNumberId) => currentReadingFor(id, input) !== null || (id === 'bloodPressure' && hasUnansweredReading)
  const missing = healthNumberOrder.find((id) => shown.find((part) => part.id === id)?.earned === null && !isSaved(id) && !isLeftOut(id))
  if (!missing) return null
  if (missing === 'bloodPressure') return { kind: 'add', lineKey: 'pillar.healthNumbers.addFirst', action: 'addReading', number: missing }
  return { kind: 'add', lineKey: 'pillar.healthNumbers.addFromTest', params: { number: missing }, action: 'addReading', number: missing }
}

// Null: no card.
const measuredStepFor = (context: NextStepContext): NextStep | null => {
  const { pillar } = context
  // Before this week's focus, as on Home.
  if (context.nextFocus?.pillar === pillar.id) return { kind: 'nextFocus', actionKey: context.nextFocus.actionKey }
  if (context.focus && context.focus.pillar === pillar.id && context.focus.actionKey) {
    const { actionKey, daysDone, target } = context.focus
    return { kind: 'focus', actionKey, daysDone, target }
  }
  // The page shows its error: the points, and so what to do next, may be different (RF-216).
  if (hasUnreadPart(pillar.id, context.shown, context)) return null
  if (pillar.id === 'healthNumbers') {
    const missing = healthNumbersStepFor(context)
    if (missing) return missing
    // Nothing to add, but a number doesn't count: "You have all 7 points" would sound like praise beside a "No".
    const isCounted = (id: HealthNumberId) => (context.shown.find((part) => part.id === id)?.earned ?? null) !== null
    if (!healthNumberOrder.every(isCounted)) return null
  }
  if (pillar.earned >= pillar.available) return { kind: 'allPoints', points: pillar.available }
  const idea = firstIdeaFor(context)
  if (idea) return { kind: 'idea', idea }
  if (pillar.id === 'smokeFree' && context.input?.tobacco?.status === 'formerSmoker') {
    return { kind: 'info', lineKey: 'pillar.smokeFree.risesEachYear', action: null }
  }
  return { kind: 'nothing' }
}

export const nextStepFor = (context: NextStepContext): NextStep | null => {
  const { pillar, state } = context
  // The Activity page has its own card for `notMeasured`.
  if (state === 'loading' || state === 'error' || state === 'notMeasured') return null
  if (state === 'scoreOff') return { kind: 'scoreOff' }
  if (pillar.id === 'smokeFree') {
    const smoker = smokeFreeStepFor(context)
    if (smoker) return smoker
  }
  if (context.savedLineKey) return { kind: 'saved', lineKey: context.savedLineKey }
  if (state === 'notAdded') return addStepFor(pillar.id, context)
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

// `expiredOn`: "Last added {monthYear}. You can add a new one."
// 'unread': the answer may be saved but couldn't be read, so the row has no line and no link, and the page shows its error.
export type PartGap = { line: Message | { expiredOn: string } | 'unread'; action: AreaAction | null; question?: EntryQuestion }

export type Formatters = {
  integer: (value: number) => string
  decimal: (value: number) => string
  duration: (hours: number) => string
  answer: (value: boolean) => string
  closePeople: (band: string) => string
}

const keyOf = (pillar: PillarId, part: string, leaf: string): TranslationKey => `pillar.${pillar}.${part}.${leaf}` as TranslationKey

export const partNameKey = (pillar: PillarId, part: string): TranslationKey => keyOf(pillar, part, 'name')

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
// quote yet, or has its own (`useMeasureLines` for weight and waist; dates of VO2 max, WHO-5 and purpose answers are not stored with the input).
export const partStatusFor = (pillar: PillarId, part: string, input: ScoringInput | null, format: Formatters): Message | null => {
  if (!input) return null
  const activity = input.activity
  const food = input.food
  const sleep = input.sleep
  const family = input.familyFriends
  switch (`${pillar}.${part}`) {
    case 'activity.steps':
      return present(activity?.avgDailySteps) ? { key: 'pillar.activity.steps.status', params: { steps: format.integer(activity.avgDailySteps) } } : null
    case 'activity.activeMinutes':
      return present(activity?.activeMinutesWeek) ? { key: 'pillar.activity.activeMinutes.status', params: { minutes: Math.round(activity.activeMinutesWeek) } } : null
    case 'activity.sitting':
      return present(activity?.sittingHoursPerDay) ? { key: 'pillar.activity.sitting.status', params: { hours: format.decimal(activity.sittingHoursPerDay) } } : null
    case 'activity.tv':
      return present(activity?.tvHoursPerDay) ? { key: 'pillar.activity.tv.status', params: { hours: format.decimal(activity.tvHoursPerDay) } } : null
    case 'food.goodGroups':
      return present(food?.avgGoodGroups) ? { key: 'pillar.food.goodGroups.status', params: { avg: format.decimal(food.avgGoodGroups), days: food.loggedDays } } : null
    case 'food.limitFoods':
      return present(food?.avgLimitGroups) ? { key: 'pillar.food.limitFoods.status', params: { avg: format.decimal(food.avgLimitGroups), days: food.loggedDays } } : null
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

export type PartGapContext = Pick<NextStepContext, 'card' | 'answers' | 'isWeekAnswered' | 'savedLineKey' | 'isUnread'> & {
  /** The page's state is Building: the area has answers, so a part the check-in fills isn't "Not added yet". */
  isAreaBuilding: boolean
}

const notAddedLine: Message = { key: 'pillar.detail.notAddedYet' }
const checkInGap: PartGap = { line: { key: 'pillar.detail.gapCheckIn' }, action: null }
const weeklyGap: PartGap = { line: { key: 'pillar.detail.gapWeeklyReview' }, action: null }

const askPart = (question: EntryQuestion, expiredOn?: string): PartGap => ({
  line: expiredOn === undefined ? notAddedLine : { expiredOn },
  action: 'addNow',
  question,
})

// The gap line for a part with no value (6.2, section 9), with a link only when it leads to that part's question. Never
// "missing", never 0, and never "Not added yet" for an answer that couldn't be read (RF-216).
export const partGapFor = (pillar: PillarId, part: string, context: PartGapContext): PartGap => {
  const gap = readPartGapFor(pillar, part, context)
  return context.isUnread && gap.question ? { line: 'unread', action: null } : gap
}

/**
 * Whether a part that asks for an answer couldn't be read, so the page shows its error under the parts. In Body also one
 * with points: a newer weight or waist may be saved.
 */
export const hasUnreadPart = (pillar: PillarId, parts: readonly ComponentResult[], context: Omit<PartGapContext, 'isAreaBuilding'>): boolean =>
  context.isUnread &&
  parts.some((part) => (part.earned === null ? partGapFor(pillar, part.id, { ...context, isAreaBuilding: false }).line === 'unread' : pillar === 'body'))

const readPartGapFor = (pillar: PillarId, part: string, { card, answers, isWeekAnswered, savedLineKey, isAreaBuilding }: PartGapContext): PartGap => {
  const { expiredOn, hasHeight, hasWeight, hasWaist, alcohol } = answers
  const checkIn = card === 'open' ? 'checkIn' : null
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
      return isWeekAnswered ? weeklyGap : { ...weeklyGap, action: 'addNow', question: 'strength' }
    case 'sleep.duration':
      return { line: { key: 'pillar.detail.gapDevice' }, action: checkIn }
    case 'sleep.regularity':
      return { line: { key: 'pillar.sleep.regularity.gap' }, action: null }
    case 'sleep.rested':
      return { line: { key: 'pillar.sleep.rested.gap' }, action: null }
    case 'alcohol.pattern':
      if (alcohol === null) return askPart('alcohol')
      if (savedLineKey) return { line: { key: 'pillar.detail.savedNotMeasured' }, action: null }
      return isAreaBuilding ? checkInGap : { line: notAddedLine, action: checkIn }
    case 'food.goodGroups':
    case 'food.limitFoods':
    case 'mood.trend':
      return isAreaBuilding ? checkInGap : { line: notAddedLine, action: checkIn }
    case 'familyFriends.closePeople':
      return askPart('closePeople', expiredOn.close_people)
    case 'familyFriends.groups':
      return askPart('groups', expiredOn.groups)
    case 'purpose.purpose':
      return askPart('purpose', expiredOn.purpose)
    case 'body.bmi':
      return hasWeight && !hasHeight ? askPart('height') : askPart('weight', expiredOn.weight)
    case 'body.waistToHeight':
      return hasWaist && !hasHeight ? askPart('height') : askPart('waist', expiredOn.waist)
    case 'smokeFree.tobaccoStatus':
      return askPart('tobacco', expiredOn.tobacco)
    default:
      // Build note 20.5: no practice picker in v1, so no link.
      return { line: notAddedLine, action: null }
  }
}

// Section 8, line 5: where the area's data comes from.
export type SourceId = 'health' | 'checkIns' | 'weeklyReview' | 'answers' | 'readings'

/** None for Body while the weight that counts is from the health app: it isn't an answer, and which app it was isn't known. */
export const sourcesFor = (pillar: PillarId, { isWeightFromHealthApp }: { isWeightFromHealthApp: boolean }): readonly SourceId[] => {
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
      return isWeightFromHealthApp ? [] : ['answers']
    case 'smokeFree':
    case 'purpose':
      return ['answers']
  }
}
