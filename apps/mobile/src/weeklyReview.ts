import { countsSteps, currentScoringConfig, focusWeekMaxDays, pickFocus, type FocusDay, type PillarId, type ScoreResult, type TobaccoStatus } from '@tothe100/core-scoring'
import type { SupportedLanguage } from '@tothe100/core-i18n'
import type { CheckInAnswers, CheckInRecord, FocusInput, FocusRecord, HealthWeight, PeriodicAnswer, PeriodicAnswerRecord, WeeklyAnswers, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { addDays, emptyAnswers, isFoodComplete, isFoodHalfAnswered } from './checkInAnswers'
import {
  alcoholCaution,
  areaPickerOrder,
  cravingPlanIdeaId,
  firstReviewOnboardingDay,
  focusIdeaById,
  focusLibrary,
  oneOffFocusIdeaIds,
  weeklyReviewConfig,
  who5Enabled,
  type FocusIdea,
  type TypicalDay,
} from './consts'
import { daysBetween, dayNumber } from './homeState'
import { lastReviewDay, nextReviewDay, type ReviewDayHistory } from './reviewDays'

// The weekly review's display and due rules (docs/design/weekly-review.md 1.0). Pure functions over stored records;
// nothing here scores anything (core-scoring does). Days are local "YYYY-MM-DD" keys; the review window is the
// review day's check-in day (04:00 to 03:59), so callers pass checkInDayFor(now) as "today".

// ---- Weeks ------------------------------------------------------------------------------------------------

export type ReviewWeek = {
  reviewDay: string
  // Review day − 6 (weekly_answers.week_start).
  weekStart: string
  // Review day + 1 (focus.week_start).
  focusWeekStart: string
  // The 7 days of the review week, oldest first.
  days: string[]
}

export const reviewWeekFor = (reviewDayKey: string): ReviewWeek => ({
  reviewDay: reviewDayKey,
  weekStart: addDays(reviewDayKey, -6),
  focusWeekStart: addDays(reviewDayKey, 1),
  days: Array.from({ length: 7 }, (_, index) => addDays(reviewDayKey, index - 6)),
})

// The review week of the coming review: the one that ends on the first review day on or after `day`.
export const currentReviewWeekFor = (day: string, history: ReviewDayHistory): ReviewWeek => reviewWeekFor(nextReviewDay(history, day))

// Section "First review": from onboarding day 3. A review day on day 1 or 2 has no review.
export const isReviewEligible = (reviewDayKey: string, onboardingDay: string): boolean =>
  dayNumber(onboardingDay, reviewDayKey) >= firstReviewOnboardingDay

export const firstReviewDayFor = (onboardingDay: string, history: ReviewDayHistory): string =>
  nextReviewDay(history, addDays(onboardingDay, firstReviewOnboardingDay - 1))

export const isFirstReview = (reviewDayKey: string, onboardingDay: string, history: ReviewDayHistory): boolean =>
  reviewDayKey === firstReviewDayFor(onboardingDay, history)

// H2: the onboarding strength answer is stored for the week of the last review day before the onboarding day.
export const onboardingStrengthWeekStart = (onboardingDay: string, history: ReviewDayHistory): string =>
  reviewWeekFor(lastReviewDay(history, addDays(onboardingDay, -1))).weekStart

export const monthOf = (day: string): string => day.slice(0, 7)

// ---- Local state ------------------------------------------------------------------------------------------

export type ItemsDraft = { weekStart: string; answers: (number | null)[] }

// Local only (Build notes, gap 2), one JSON document in weekly_review_state.
export type ReviewLocalState = {
  who5Draft: ItemsDraft | null
  purposeDraft: ItemsDraft | null
  // "YYYY-MM": WHO-5 was skipped in a review this calendar month.
  who5SkippedMonth: string | null
  // Day the quit offer was last shown (Dr. Fatima F3: not again for 4 weeks).
  quitOfferShownOn: string | null
  teaserShownMonth: string | null
  // Review day of the last review that showed the quarterly block.
  lastQuarterlyOn: string | null
  // The screens planned when this week's review opened, so "Change answers" shows the same ones.
  plan: { weekStart: string; screens: ScreenId[] } | null
  // The furthest screen reached, for "Continue" and Home's "Finish your weekly review" (K1).
  reached: { weekStart: string; screen: ScreenId } | null
  // Skipped-week questions offered in the check-in (12.1): each once, one a day.
  catchUp: { weekStart: string; offered: CatchUpQuestion[]; today: { day: string; question: CatchUpQuestion } | null } | null
  // Days filled in on "Fill in other days": they stay listed when the step opens again (RF-203).
  // `onlyAlcohol`: those of them that asked only Alcohol (RF-310).
  otherDaysFilled: { weekStart: string; days: string[]; onlyAlcohol?: string[] } | null
  // H2 row written for this onboarding day.
  onboardingStrengthWritten: boolean
  // RF-33: screen 8's "Make it my focus" was saved as a focus row (or is no longer due).
  onboardingFocusWritten: boolean
  // Areas to add, "Not now": item id to the check-in day it was put off on (areasToAdd.ts).
  areasPutOff: Readonly<Record<string, string>>
}

export const emptyLocalState: ReviewLocalState = {
  who5Draft: null,
  purposeDraft: null,
  who5SkippedMonth: null,
  quitOfferShownOn: null,
  teaserShownMonth: null,
  lastQuarterlyOn: null,
  plan: null,
  reached: null,
  catchUp: null,
  otherDaysFilled: null,
  onboardingStrengthWritten: false,
  onboardingFocusWritten: false,
  areasPutOff: {},
}

export const parseLocalState = (json: string | null): ReviewLocalState => {
  if (!json) return emptyLocalState
  try {
    const parsed: unknown = JSON.parse(json)
    return typeof parsed === 'object' && parsed !== null ? { ...emptyLocalState, ...(parsed as Partial<ReviewLocalState>) } : emptyLocalState
  } catch {
    return emptyLocalState
  }
}

export type ItemAnswer = { kind: 'who5' | 'purpose'; weekStart: string; index: number; value: number; today: string }

const itemQuestions = { who5: { draft: 'who5Draft', count: 5 }, purpose: { draft: 'purposeDraft', count: 2 } } as const

const itemsAnswer = (kind: ItemAnswer['kind'], items: number[], today: string): PeriodicAnswer => {
  const total = items.reduce((sum, item) => sum + item, 0)
  const value = kind === 'who5' ? total : Math.round((total / items.length) * 10) / 10
  return { answerType: kind, answeredOn: today, value, itemAnswers: items }
}

/** Both purpose statements at once, without a draft (Areas to add, A4). */
export const purposeAnswer = (statements: readonly [number, number], today: string): PeriodicAnswer => itemsAnswer('purpose', [...statements], today)

// WHO-5 and purpose (6.1, 7): a draft on the phone until every statement is answered, and then also the full answer. Both
// come from the same `state`, so an old draft that was deleted is never completed (RF-165).
export const withItemAnswer = (
  state: ReviewLocalState,
  { kind, weekStart, index, value, today }: ItemAnswer,
): { state: ReviewLocalState; completed: PeriodicAnswer | null } => {
  const { draft, count } = itemQuestions[kind]
  const current = state[draft]
  const items = current?.weekStart === weekStart ? [...current.answers] : Array.from({ length: count }, () => null)
  items[index] = value
  const next: ReviewLocalState = { ...state, [draft]: { weekStart, answers: items } }
  if (!items.every((item): item is number => item !== null)) return { state: next, completed: null }
  return { state: next, completed: itemsAnswer(kind, items, today) }
}

// ---- Screens and the plan ---------------------------------------------------------------------------------

export type ScreenId =
  | 'week'
  | 'typicalDay'
  | 'social'
  | 'strength'
  | 'sitting'
  | 'cigarettes'
  | 'otherDays'
  | 'who5.0'
  | 'who5.1'
  | 'who5.2'
  | 'who5.3'
  | 'who5.4'
  | 'weight'
  | 'purpose.0'
  | 'purpose.1'
  | 'closePeople'
  | 'groups'
  | 'waist'
  | 'focus'

export type ReviewBlock = 'week' | 'questions' | 'monthly' | 'quarterly' | 'focus'

export const blockOf = (screen: ScreenId): ReviewBlock => {
  if (screen === 'week') return 'week'
  if (screen === 'focus') return 'focus'
  if (screen.startsWith('who5') || screen === 'weight') return 'monthly'
  if (screen.startsWith('purpose') || screen === 'closePeople' || screen === 'groups' || screen === 'waist') return 'quarterly'
  return 'questions'
}

export const who5Screens: ScreenId[] = ['who5.0', 'who5.1', 'who5.2', 'who5.3', 'who5.4']

export type QuarterlyItems = { purpose: boolean; closePeople: boolean; groups: boolean; waist: boolean }

export type ReviewPlanInput = {
  asksTypicalDay: boolean
  asksStrength: boolean
  asksSitting: boolean
  asksCigarettes: boolean
  hasOtherDays: boolean
  monthly: { who5: boolean; weight: boolean }
  quarterly: QuarterlyItems
}

// Section 3, "Screen order": only screens that apply; one add-on block per review.
export const planReview = ({ asksTypicalDay, asksStrength, asksSitting, asksCigarettes, hasOtherDays, monthly, quarterly }: ReviewPlanInput): ScreenId[] => {
  const hasMonthly = monthly.who5 || monthly.weight
  const quarterlyScreens: ScreenId[] = hasMonthly
    ? []
    : [
        ...(quarterly.purpose ? (['purpose.0', 'purpose.1'] as const) : []),
        ...(quarterly.closePeople ? (['closePeople'] as const) : []),
        ...(quarterly.groups ? (['groups'] as const) : []),
        ...(quarterly.waist ? (['waist'] as const) : []),
      ]
  return [
    'week',
    ...(asksTypicalDay ? (['typicalDay'] as const) : []),
    'social',
    ...(asksStrength ? (['strength'] as const) : []),
    ...(asksSitting ? (['sitting'] as const) : []),
    ...(asksCigarettes ? (['cigarettes'] as const) : []),
    ...(hasOtherDays ? (['otherDays'] as const) : []),
    ...(monthly.who5 ? who5Screens : []),
    ...(monthly.weight ? (['weight'] as const) : []),
    ...quarterlyScreens,
    'focus',
  ]
}

// "Change answers" (section 11): the review's question screens, without step 1 and the focus step.
export const editScreensFor = (planned: readonly ScreenId[]): ScreenId[] => planned.filter((screen) => screen !== 'week' && screen !== 'focus')

export type StepLine = { block: ReviewBlock; current: number; total: number }

// "This week's questions · 2 of 4": the position counts only the block's own screens.
export const stepLineFor = (screens: readonly ScreenId[], index: number): StepLine => {
  const screen = screens[index] ?? 'week'
  const block = blockOf(screen)
  const inBlock = screens.filter((entry) => blockOf(entry) === block)
  return { block, current: inBlock.indexOf(screen) + 1, total: inBlock.length }
}

export const reviewMinutesFor = (screens: readonly ScreenId[]): number => {
  if (screens.some((screen) => blockOf(screen) === 'quarterly')) return weeklyReviewConfig.minutes.quarterly
  if (screens.some((screen) => blockOf(screen) === 'monthly')) return weeklyReviewConfig.minutes.monthly
  return weeklyReviewConfig.minutes.normal
}

// ---- Due rules ---------------------------------------------------------------------------------------------

const latestOf = (answers: readonly PeriodicAnswerRecord[], type: PeriodicAnswerRecord['answerType']): PeriodicAnswerRecord | null =>
  answers.filter((answer) => answer.answerType === type).sort((a, b) => b.answeredOn.localeCompare(a.answeredOn))[0] ?? null

const olderThan = (day: string | null, today: string, days: number): boolean => day === null || daysBetween(day, today) > days

export type MonthlyDueInput = {
  isFirstReview: boolean
  reviewDay: string
  // The day the review is opened, on or after the review day. An answer of a later day doesn't count (RF-277, RF-280).
  today: string
  language: SupportedLanguage
  periodic: readonly PeriodicAnswerRecord[]
  state: ReviewLocalState
  // Onboarding day, when onboarding had a weight.
  onboardingWeightDay: string | null
  // `hasSmartScaleFor`.
  hasSmartScale: boolean
}

/**
 * Section 6.2: a saved weight from the health app in the smart-scale window, so the review doesn't ask for one. A deleted one
 * isn't in `healthWeights`; without a valid health agreement none is used. One of a day after today doesn't count (RF-277).
 */
export const hasSmartScaleFor = (
  healthWeights: readonly HealthWeight[],
  { reviewDay, today, isHealthOn }: { reviewDay: string; today: string; isHealthOn: boolean },
): boolean => isHealthOn && healthWeights.some(({ day }) => day <= today && daysBetween(day, reviewDay) <= weeklyReviewConfig.smartScaleWindowDays)

// Section 6: WHO-5 once a calendar month (behind the per-language flag), weight when no smart scale and older than 28 days.
export const monthlyDueFor = ({ isFirstReview, reviewDay, today, language, periodic, state, onboardingWeightDay, hasSmartScale }: MonthlyDueInput) => {
  if (isFirstReview) return { who5: false, weight: false }
  const month = monthOf(reviewDay)
  const who5DoneThisMonth = periodic.some((answer) => answer.answerType === 'who5' && answer.answeredOn <= today && monthOf(answer.answeredOn) === month)
  const who5 = who5Enabled[language] && !who5DoneThisMonth && state.who5SkippedMonth !== month
  const typedWeightDays = periodic.filter(({ answerType }) => answerType === 'weight').map(({ answeredOn }) => answeredOn)
  const latestWeightDay = [...typedWeightDays, onboardingWeightDay].filter((day): day is string => day !== null && day <= today).sort().at(-1) ?? null
  const weight = !hasSmartScale && olderThan(latestWeightDay, reviewDay, weeklyReviewConfig.weightDueAfterDays)
  return { who5, weight }
}

export type QuarterlyDueInput = {
  reviewDay: string
  // As in `MonthlyDueInput`. An answer or a last block of a later day doesn't count (RF-280).
  today: string
  firstReviewDay: string
  periodic: readonly PeriodicAnswerRecord[]
  state: ReviewLocalState
  // Onboarding's close-people answer counts as an answer on the onboarding day.
  onboardingClosePeopleDay: string | null
}

// Section 7: every 13 weeks from the first review and from the last quarterly block, items that are due.
export const quarterlyDueFor = ({ reviewDay, today, firstReviewDay, periodic, state, onboardingClosePeopleDay }: QuarterlyDueInput): QuarterlyItems => {
  const none = { purpose: false, closePeople: false, groups: false, waist: false }
  const everyDays = weeklyReviewConfig.quarterlyEveryWeeks * 7
  if (daysBetween(firstReviewDay, reviewDay) < everyDays) return none
  if (state.lastQuarterlyOn !== null && state.lastQuarterlyOn <= today && daysBetween(state.lastQuarterlyOn, reviewDay) < everyDays) return none
  const given = periodic.filter(({ answeredOn }) => answeredOn <= today)
  const dayOf = (type: PeriodicAnswerRecord['answerType']) => latestOf(given, type)?.answeredOn ?? null
  const closePeopleDay = [dayOf('close_people'), onboardingClosePeopleDay].filter((day): day is string => day !== null && day <= today).sort().at(-1) ?? null
  const hasWaist = periodic.some(({ answerType }) => answerType === 'waist')
  return {
    purpose: olderThan(dayOf('purpose'), reviewDay, weeklyReviewConfig.purposeDueAfterWeeks * 7),
    closePeople: olderThan(closePeopleDay, reviewDay, weeklyReviewConfig.closePeopleDueAfterWeeks * 7),
    groups: olderThan(dayOf('groups'), reviewDay, weeklyReviewConfig.groupsDueAfterWeeks * 7),
    waist: hasWaist && olderThan(dayOf('waist'), reviewDay, weeklyReviewConfig.waistDueAfterWeeks * 7),
  }
}

// ---- Fill in other days (5.6) ------------------------------------------------------------------------------

export const hasAnyAnswer = (record: CheckInAnswers | null | undefined): boolean =>
  !!record &&
  [record.mood, record.moodTags, record.rested, record.drinks, record.smokeFree, record.goodGroups, record.limitAnswer, record.extras, record.sleepStart].some(
    (value) => value !== null,
  )

export const checkInDaysIn = (days: readonly string[], records: readonly CheckInRecord[]): number =>
  days.filter((day) => hasAnyAnswer(records.find((record) => record.day === day))).length

export type OtherDaysInput = {
  week: ReviewWeek
  today: string
  onboardingDay: string
  records: readonly CheckInRecord[]
  isDrinker: boolean
}

/** A day on the list. `asksFood` false: it is there only for its drinks answer, so only Alcohol is asked (RF-310). */
export type OtherDay = { day: string; asksFood: boolean }

/**
 * Days before today, from the onboarding day, with a food question or (drinkers) Alcohol unanswered. Newest first, at most 6.
 * With 4 or more check-in days, only what the score still needs from this week:
 * - a day with one of the two food questions answered, while there are too few complete food days (RF-260);
 * - for drinkers, a day without a drinks answer, while there are too few days with one (RF-310; Dr. Fatima, 2 January 2027,
 *   rulings-2027-01-02-step3.md, section 8). A number from a log is an answer.
 */
export const otherDaysFor = ({ week, today, onboardingDay, records, isDrinker }: OtherDaysInput): OtherDay[] => {
  const { foodLoggedDays, alcoholDaysAnswered } = currentScoringConfig.minimumData
  const answersOn = (day: string): CheckInAnswers => records.find((entry) => entry.day === day) ?? emptyAnswers
  const missesDrinks = (day: string) => isDrinker && answersOn(day).drinks === null
  const listsEveryDay = checkInDaysIn(week.days, records) < weeklyReviewConfig.catchUpBelowCheckInDays
  const needsFood = week.days.filter((day) => isFoodComplete(answersOn(day))).length < foodLoggedDays
  const needsDrinks = week.days.filter((day) => answersOn(day).drinks !== null).length < alcoholDaysAnswered
  return week.days
    .filter((day) => day >= onboardingDay && day < today)
    .flatMap((day): OtherDay[] => {
      if (listsEveryDay) return !isFoodComplete(answersOn(day)) || missesDrinks(day) ? [{ day, asksFood: true }] : []
      const asksFood = needsFood && isFoodHalfAnswered(answersOn(day))
      return asksFood || (needsDrinks && missesDrinks(day)) ? [{ day, asksFood }] : []
    })
    .reverse()
    .slice(0, weeklyReviewConfig.catchUpMaxDays)
}

export const otherDaysFilledIn = ({ otherDaysFilled }: Pick<ReviewLocalState, 'otherDaysFilled'>, weekStart: string): OtherDay[] =>
  otherDaysFilled?.weekStart === weekStart ? otherDaysFilled.days.map((day) => ({ day, asksFood: !otherDaysFilled.onlyAlcohol?.includes(day) })) : []

export const withOtherDayFilled = (state: ReviewLocalState, weekStart: string, { day, asksFood }: OtherDay): ReviewLocalState => {
  const filled = state.otherDaysFilled?.weekStart === weekStart ? state.otherDaysFilled : { weekStart, days: [] }
  const before = filled.onlyAlcohol ?? []
  const isKnown = filled.days.includes(day)
  // A day that asked only Alcohol before and asks food now keeps its food questions from here on.
  if (isKnown && !(asksFood && before.includes(day))) return state
  const onlyAlcohol = asksFood ? before.filter((other) => other !== day) : [...before, day]
  return { ...state, otherDaysFilled: { weekStart, days: isKnown ? filled.days : [...filled.days, day], ...(onlyAlcohol.length > 0 ? { onlyAlcohol } : {}) } }
}

/**
 * The days to list: those filled in during this review, then the newest open ones, at most 6, newest first (5.6). A day that was
 * filled in keeps the questions it had, so each answer can be corrected.
 */
export const withFilledDays = (openDays: readonly OtherDay[], filledDays: readonly OtherDay[]): OtherDay[] => {
  const openDay = (day: string) => openDays.find((open) => open.day === day)
  return [
    ...filledDays.map(({ day, asksFood }) => ({ day, asksFood: asksFood || openDay(day)?.asksFood === true })),
    ...openDays.filter(({ day }) => !filledDays.some((filled) => filled.day === day)),
  ]
    .slice(0, weeklyReviewConfig.catchUpMaxDays)
    .sort((first, second) => (first.day < second.day ? 1 : -1))
}

// ---- Step 1: what went well (4.1) --------------------------------------------------------------------------

export type WentWellLine =
  | { kind: 'smokeFreeDays'; count: number }
  | { kind: 'stepsDays'; count: number; goal: number }
  | { kind: 'alcoholFreeDays'; count: number }
  | { kind: 'vegetableDays'; count: number }
  | { kind: 'sleepNights'; count: number }
  | { kind: 'checkInDays'; count: number }

export type WeekFacts = {
  days: readonly string[]
  records: readonly CheckInRecord[]
  // Vegetables from confirmed meal logs, by day.
  loggedVegetableDays: readonly string[]
  stepsByDay: ReadonlyMap<string, number>
  stepGoal: number
  activityMeasured: boolean
  sleepHoursByDay: ReadonlyMap<string, number>
  quitMode: boolean
  isDrinker: boolean
}

const countDays = (days: readonly string[], test: (day: string) => boolean) => days.filter(test).length

// The first two lines that qualify, in the spec's order. "New area added" needs weekly score snapshots (not built).
export const wentWellLines = (facts: WeekFacts): WentWellLine[] => {
  const recordOf = (day: string) => facts.records.find((record) => record.day === day)
  const smokeFree = countDays(facts.days, (day) => recordOf(day)?.smokeFree === true)
  const steps = countDays(facts.days, (day) => (facts.stepsByDay.get(day) ?? 0) >= facts.stepGoal)
  const alcoholFree = countDays(facts.days, (day) => recordOf(day)?.drinks === 0)
  const vegetables = countDays(
    facts.days,
    (day) => (recordOf(day)?.goodGroups ?? []).includes('vegetables') || facts.loggedVegetableDays.includes(day),
  )
  const sleep = countDays(facts.days, (day) => {
    const hours = facts.sleepHoursByDay.get(day)
    return hours !== undefined && hours >= 7 && hours <= 9
  })
  const checkIns = checkInDaysIn(facts.days, facts.records)
  const lines: (WentWellLine | null)[] = [
    facts.quitMode && smokeFree >= 1 ? { kind: 'smokeFreeDays', count: smokeFree } : null,
    facts.activityMeasured && steps >= 3 ? { kind: 'stepsDays', count: steps, goal: facts.stepGoal } : null,
    facts.isDrinker && alcoholFree >= 2 ? { kind: 'alcoholFreeDays', count: alcoholFree } : null,
    vegetables >= 3 ? { kind: 'vegetableDays', count: vegetables } : null,
    sleep >= 3 ? { kind: 'sleepNights', count: sleep } : null,
    checkIns >= 4 ? { kind: 'checkInDays', count: checkIns } : null,
  ]
  return lines.filter((line): line is WentWellLine => line !== null).slice(0, 2)
}

// "A quiet week": no check-in answer, no steps and no sleep in the review week.
export const isQuietWeek = (facts: WeekFacts): boolean =>
  checkInDaysIn(facts.days, facts.records) === 0 &&
  facts.days.every((day) => (facts.stepsByDay.get(day) ?? 0) === 0 && !facts.sleepHoursByDay.has(day))

// ---- Questions -------------------------------------------------------------------------------------------

// Section 5.2 / Build notes: call_share is null when social days is 0 (and set back to null when changed to 0).
export const socialDaysPatch = (socialDays: number | null): Partial<WeeklyAnswers> =>
  socialDays === 0 || socialDays === null ? { socialDays, callShare: null } : { socialDays }

// "In person or by phone" is shown only under social days: without them (deleted meanwhile) it is not saved, unless the
// change brings them itself (RF-165). Null: nothing is left to save.
export const weekChangeFor = (weeks: readonly WeeklyAnswersRecord[], weekStart: string, change: Partial<WeeklyAnswers>): Partial<WeeklyAnswers> | null => {
  const { callShare, ...rest } = change
  const socialDays = change.socialDays ?? weeks.find((record) => record.weekStart === weekStart)?.socialDays ?? 0
  if (callShare === undefined || callShare === null || socialDays > 0) return change
  return Object.keys(rest).length > 0 ? rest : null
}

// "Same as last week · 6 hours": this question's value in the week of the review before this one (RF-201). Only the row that
// ends on that review day: after a changed day, one from Areas to add can lie between the two reviews. Null when that
// review was skipped or has no answer.
export const lastWeekValue = (weeks: readonly WeeklyAnswersRecord[], history: ReviewDayHistory, weekStart: string, key: keyof WeeklyAnswers): number | null => {
  const dayBeforeReview = addDays(weekStart, 5)
  const previous = reviewWeekFor(lastReviewDay(history, dayBeforeReview))
  return weeks.find((record) => record.weekStart === previous.weekStart)?.[key] ?? null
}

export type QuitOfferInput = {
  answer: number | null
  weekStart: string
  weeks: readonly WeeklyAnswersRecord[]
  onboardingPerDay: number | null
  shownOn: string | null
  today: string
}

// Section 5.5 and Dr. Fatima F3: "zero" at 0, "lower" below the last answered week in 8 weeks (else onboarding),
// and at most once every 4 weeks from when it was shown.
export const quitOfferFor = ({ answer, weekStart, weeks, onboardingPerDay, shownOn, today }: QuitOfferInput): 'zero' | 'lower' | null => {
  if (answer === null) return null
  if (shownOn !== null && daysBetween(shownOn, today) < weeklyReviewConfig.quitOfferHideWeeks * 7) return null
  if (answer === 0) return 'zero'
  const earliest = addDays(weekStart, -weeklyReviewConfig.quitOfferCompareWeeks * 7)
  const previous = [...weeks]
    .filter((record) => record.weekStart < weekStart && record.weekStart >= earliest && record.cigarettes !== null)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0]?.cigarettes
  const compareWith = previous ?? onboardingPerDay
  return compareWith !== null && compareWith !== undefined && answer < compareWith ? 'lower' : null
}

// ---- Focus (section 8; architecture 5.3.4 H8) --------------------------------------------------------------

// RF-33: the focus chosen on screen 8 becomes a row when the store first opens, unless a focus already runs or the
// first focus week is over (a second phone restoring old answers, say).
export const isOnboardingFocusDue = (rows: readonly FocusRecord[], today: string, onboardingDay: string): boolean =>
  latestFocusFor(rows, today) === null && today >= onboardingDay && today < addDays(onboardingDay, 7)

/**
 * The latest row that started on or before today, at most `focusWeekMaxDays` back (H8), also after its last day, so the
 * setup focus isn't saved a second time. Every screen gets its rows from `focusRowsOn` (carriedFocus.ts).
 */
export const latestFocusFor = (rows: readonly FocusRecord[], today: string): FocusRecord | null =>
  [...rows]
    .filter((row) => row.weekStart <= today && daysBetween(row.weekStart, today) < focusWeekMaxDays)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ?? null

/** A focus that starts on the review day or the day before runs to the review after that one (RF-294). */
const focusWeekMinDays = 3

/**
 * The last day of a focus that counts (architecture 5.3.6), the earliest of three: the day before the next row starts, the
 * first review day from two days after it started, and day 10 (H8). So a later row never makes an ended focus longer. A changed focus ends with
 * its week (RF-295).
 */
export const lastFocusDayFor = (row: FocusRecord, rows: readonly FocusRecord[], history: ReviewDayHistory): string => {
  const daysBeforeNext = rows.filter((other) => other.weekStart > row.weekStart).map((other) => addDays(other.weekStart, -1))
  const reviewDay = nextReviewDay(history, addDays(row.weekStart, focusWeekMinDays - 1))
  const maxLastDay = addDays(row.weekStart, focusWeekMaxDays - 1)
  return [...daysBeforeNext, reviewDay, maxLastDay].reduce((first, day) => (day < first ? day : first))
}

/** This week's focus on Home, the area pages and focus detail: the latest live row, up to the last day it can count (RF-294). An older one never comes back. */
export const currentFocusFor = (rows: readonly FocusRecord[], today: string, history: ReviewDayHistory): FocusRecord | null => {
  const latest = latestFocusFor(rows, today)
  return latest && today <= lastFocusDayFor(latest, rows, history) ? latest : null
}

/**
 * The focus rows without the ones that ended with a saved review (weekly review 8). Such a review writes next week's row,
 * or none when nothing is carried on; then there is no focus from the day after it (Halimat, RF-267). A focus chosen on
 * review day before that goes on. After a skipped review `focusRowsOn` decides.
 */
export const runningFocusRows = ({ focus, weeks }: { focus: readonly FocusRecord[]; weeks: readonly Pick<WeeklyAnswersRecord, 'weekStart' | 'completedAt'>[] }, today: string): FocusRecord[] => {
  const savedReviewDays = weeks.filter((week) => week.completedAt).map((week) => addDays(week.weekStart, 6))
  return focus.filter((row) => !savedReviewDays.some((reviewDay) => (row.countsFrom ?? row.weekStart) < reviewDay && reviewDay < today))
}

/**
 * Whether a saved focus is shown and counted. One with a walking idea can be from before the wheelchair answer changed, or
 * from before Activity needed one. Its row stays, for a later "No" before a saved review ends its week (`runningFocusRows`).
 */
export const isFocusShown = ({ action }: Pick<FocusRecord, 'action'>, wheelchair: boolean | null): boolean =>
  countsSteps(wheelchair) || focusIdeaById(action)?.onlyWithoutWheelchair !== true

// Areas dismissed in the last 4 focus rows are not suggested.
export const dismissedPillarsFor = (rows: readonly FocusRecord[], beforeWeekStart: string): PillarId[] => [
  ...new Set(
    [...rows]
      .filter((row) => row.weekStart < beforeWeekStart)
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
      .slice(0, 4)
      .flatMap((row) => row.dismissedPillars as PillarId[]),
  ),
]

// Scoring spec 9 (vape quit-plan ruling, section 3): Smoke-free is never a focus for a current smoker (level
// `quitPlan`) or for anyone with an active quit plan, smoker or vaper, in any phase: they have the quit plan instead.
// A finished plan is not active.
const isFocusCandidate = (pillar: ScoreResult['pillars'][number], hasActiveQuitPlan: boolean): boolean =>
  pillar.measured && pillar.level !== 'quitPlan' && !(hasActiveQuitPlan && pillar.id === 'smokeFree')

// Areas that can't be a focus for this person: Smoke-free while a quit plan is active (scoring spec 9), and Body with
// a low BMI (compliance 6.3, F3: no Body food or activity idea in a band that scores lower for being low).
const blockedAreasFor = (hasActiveQuitPlan: boolean, lowBmi: boolean): PillarId[] => [
  ...(hasActiveQuitPlan ? (['smokeFree'] as const) : []),
  ...(lowBmi ? (['body'] as const) : []),
]

// Kataoka's no-ideas rule (weekly review 8 and 8.2, 18 Dec 2026): an area with no fitting idea after the `ideasFor`
// filters (one-offs held back for 4 focus weeks included) is never suggested, never the fallback and not in "Choose an
// area", so no row leads to an empty list. It comes back when an idea does.
export const hasFittingIdea = (pillar: PillarId, filter: IdeaFilter): boolean => ideasFor(pillar, filter).length > 0

const areasWithoutIdeas = (filter: IdeaFilter): PillarId[] => areaPickerOrder.filter((id) => !hasFittingIdea(id, filter))

// Measured areas a focus can be chosen from, in Home's group order, each with at least one fitting idea.
export const focusAreasFor = (result: ScoreResult, order: readonly PillarId[], hasActiveQuitPlan: boolean, filter: IdeaFilter): PillarId[] =>
  order.filter((id) => {
    const pillar = result.pillars.find((entry) => entry.id === id)
    return !!pillar && isFocusCandidate(pillar, hasActiveQuitPlan) && !(filter.lowBmi && id === 'body') && hasFittingIdea(id, filter)
  })

// The suggested area, else the onboarding main focus. Never Smoke-free while a quit plan is active, never Body with a
// low BMI, never an area with no fitting idea for this person.
export const suggestedAreaFor = (
  result: ScoreResult,
  dismissed: readonly PillarId[],
  fallback: PillarId | null,
  hasActiveQuitPlan: boolean,
  filter: IdeaFilter,
): PillarId | null => {
  const blocked = [...blockedAreasFor(hasActiveQuitPlan, filter.lowBmi), ...areasWithoutIdeas(filter)]
  const usableFallback = fallback !== null && blocked.includes(fallback) ? null : fallback
  return pickFocus(result, [...dismissed, ...blocked]) ?? usableFallback
}

// Who an idea may be offered to, beyond the area (weekly review 8, focus-detail 10.3-10.4, Dr. Fatima 5.4). Every
// caller passes all of them, so no screen can forget a guard.
export type IdeaOffer = {
  // null: not answered. Only "No" gets the walking, standing and garden ideas (`onlyWithoutWheelchair`).
  wheelchair: boolean | null
  // F8: `smokeFree.smokeFreeHome` only when someone smokes at home.
  smokeAtHome: boolean | null
  // 10.3: the step idea only with a Health step total on one of the last 7 check-in days.
  hasRecentSteps: boolean
  // RF-146: "Yes" to the alcohol question in setup. Without it no Alcohol idea at all (compliance 6.4).
  drinksAlcohol: boolean
  // RF-146 (`canOfferAlcoholFreeDayFor`). When false "An alcohol-free day" is left out, so cutting-down ideas come first.
  canOfferAlcoholFreeDay: boolean
  // Compliance 6.3, F3: BMI in a band the config scores lower for being low (`isLowBmiForIdeas`). No Body idea at all.
  lowBmi: boolean
  // Weekly review 8.2 (Dr. Fatima, 18 Dec 2026): the scoring tobacco status. `smokeFree.cravingPlan` only for vape-only
  // and former users (a finished quit plan is former); never for someone who never used tobacco. null: not answered.
  tobaccoStatus: TobaccoStatus | null
  // Weekly review 8.1: one-off ideas counted in the focus week being chosen for or in the 4 focus rows before it
  // (`heldBackOneOffsFor`). Not offered, not kept.
  heldBackIdeas: readonly string[]
}

export type IdeaFilter = IdeaOffer & { typicalDay: TypicalDay | null; excludeAction: string | null }

// Vape-only, or a former smoker or vaper (scoring has one `formerSmoker` status for both). Current smokers and anyone
// with an active quit plan never reach the Smoke-free ideas (scoring spec 9).
const usesOrUsedNicotine = (status: TobaccoStatus | null): boolean => status === 'vapeOnly' || status === 'formerSmoker'

export const isOneOffIdea = (action: string): boolean => (oneOffFocusIdeaIds as readonly string[]).includes(action)

/**
 * Weekly review 8.1: once a one-off idea has a counted day in a focus week, it isn't offered (ideas, "Keep", area
 * detail) for the rest of that week and the next 4 focus weeks. Choosing for `targetWeekStart`, that is the target
 * week's own row and the 4 focus weeks before it (the `dismissed_pillars` window), from the counted days of each. A focus
 * that started again after a skipped review (RF-295) has no row, so its week is known from its counted days.
 */
export const heldBackOneOffsFor = (rows: readonly FocusRecord[], days: readonly Pick<FocusDay, 'weekStart' | 'action'>[], targetWeekStart: string): string[] => {
  const before = [...new Set([...rows, ...days].map(({ weekStart }) => weekStart))]
    .filter((weekStart) => weekStart < targetWeekStart)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 4)
  const window = new Set([targetWeekStart, ...before])
  return [...new Set(days.filter((day) => window.has(day.weekStart) && isOneOffIdea(day.action)).map((day) => day.action))]
}

/** Whether an idea may be offered (picker, "Keep", area detail next step) to this person. */
export const isOfferedIdea = (entry: FocusIdea, offer: IdeaOffer): boolean => {
  if (!countsSteps(offer.wheelchair) && entry.onlyWithoutWheelchair) return false
  if (entry.id === 'smokeFree.smokeFreeHome' && offer.smokeAtHome !== true) return false
  if (entry.check.type === 'automatic' && entry.check.measure.kind === 'steps' && !offer.hasRecentSteps) return false
  if (entry.pillar === 'alcohol' && !offer.drinksAlcohol) return false
  if (entry.id === alcoholCaution.freeDayIdeaId && !offer.canOfferAlcoholFreeDay) return false
  if (offer.lowBmi && entry.pillar === 'body') return false
  if (entry.id === cravingPlanIdeaId && !usesOrUsedNicotine(offer.tobaccoStatus)) return false
  if (offer.heldBackIdeas.includes(entry.id)) return false
  return true
}

export const ideasFor = (pillar: PillarId, { typicalDay, excludeAction, ...offer }: IdeaFilter): FocusIdea[] =>
  focusLibrary
    .filter((entry) => entry.pillar === pillar && entry.id !== excludeAction)
    .filter((entry) => isOfferedIdea(entry, offer))
    .filter((entry) => !(typicalDay === 'shiftWork' && entry.afterLunch))
    .slice(0, 3)

/**
 * The one idea area detail offers as its next step for an area (pillar-detail 13), with every guard of `isOfferedIdea`.
 * No Body idea with a low BMI (RF-02). Smoke-free offers only the smoke-free home idea, and only to someone who smokes
 * at home (F8). Onboarding screen 8 uses the same rule (RF-33).
 */
export const firstIdeaForArea = (pillar: PillarId, filter: IdeaFilter): FocusIdea | null => {
  if (pillar === 'body' && filter.lowBmi) return null
  if (pillar === 'smokeFree') {
    if (filter.smokeAtHome !== true) return null
    return ideasFor('smokeFree', { ...filter, typicalDay: null }).find((idea) => idea.id === 'smokeFree.smokeFreeHome') ?? null
  }
  return ideasFor(pillar, filter)[0] ?? null
}

/**
 * Onboarding screen 8's first step (RF-33): the first idea of the measured area with the most to gain, so "Make it my
 * focus" saves a real focus that can count. An area with no idea for this person is passed over for the next one.
 */
export const firstStepIdeaFor = (result: ScoreResult, filter: IdeaFilter): FocusIdea | null => {
  const passedOver: PillarId[] = filter.lowBmi ? ['body'] : []
  for (let pillar = pickFocus(result, passedOver); pillar !== null; pillar = pickFocus(result, passedOver)) {
    const idea = firstIdeaForArea(pillar, filter)
    if (idea) return idea
    passedOver.push(pillar)
  }
  return null
}

export type FocusChoice ={ kind: 'idea'; idea: FocusIdea } | { kind: 'keep' } | { kind: 'none' }

// This week's focus may be kept or copied forward, except a Smoke-free focus while a quit plan is active: it finishes
// its week and is never carried on (section 8; scoring spec 9). Nor an idea no longer offered to the person (Dr. Fatima
// RF-146: "An alcohol-free day" is kept only while it may be offered), when `offer` is given. Nor any Body focus with a
// low BMI (compliance 6.3, F3), whatever its idea.
export const canCarryFocusForward = (current: FocusRecord | null, hasActiveQuitPlan = false, offer?: IdeaOffer): current is FocusRecord => {
  if (!current || (hasActiveQuitPlan && current.pillar === 'smokeFree')) return false
  if (offer?.lowBmi && current.pillar === 'body') return false
  const entry = offer ? focusIdeaById(current.action) : undefined
  return !(entry && offer && !isOfferedIdea(entry, offer))
}

// "Save my week" (section 8): the ticked idea, or a copy of this week's focus ("Keep" or nothing ticked), or no row.
export const focusToSave = (
  choice: FocusChoice,
  {
    focusWeekStart,
    current,
    suggested,
    hasActiveQuitPlan = false,
    offer,
    countsFrom,
    canKeep = true,
  }: {
    focusWeekStart: string
    current: FocusRecord | null
    suggested: PillarId | null
    hasActiveQuitPlan?: boolean
    offer?: IdeaOffer
    // A change of focus inside a week that already has one: the first day that counts (architecture 5.3.6).
    countsFrom?: string | null
    // false in the picker's change mode: nothing ticked saves nothing (focus-detail 7).
    canKeep?: boolean
  },
): FocusInput | null => {
  const carried = canKeep && canCarryFocusForward(current, hasActiveQuitPlan, offer) ? { pillar: current.pillar, action: current.action } : null
  // A ticked idea no longer offered (the offer changed while the picker was open) is not saved.
  const ticked = choice.kind === 'idea' && (!offer || isOfferedIdea(choice.idea, offer)) ? choice.idea : null
  const chosen = ticked ? { pillar: ticked.pillar, action: ticked.id } : carried
  if (!chosen) return null
  const dismissed = suggested !== null && suggested !== chosen.pillar ? [suggested] : []
  const focus = { weekStart: focusWeekStart, pillar: chosen.pillar, action: chosen.action, progressDays: 0, dismissedPillars: dismissed }
  return countsFrom === undefined ? focus : { ...focus, countsFrom }
}

// ---- Skipped week (section 12) -----------------------------------------------------------------------------

export type CatchUpQuestion = 'social' | 'strength' | 'sitting' | 'cigarettes'

export type SkippedWeekInput = {
  today: string
  history: ReviewDayHistory
  onboardingDay: string
  weeks: readonly WeeklyAnswersRecord[]
}

// The latest review week whose review wasn't saved, for the 6 days after its review day, also when a changed review day makes
// the next review later. Older skipped weeks are dropped.
export const skippedWeekFor = ({ today, history, onboardingDay, weeks }: SkippedWeekInput): ReviewWeek | null => {
  const skippedDay = lastReviewDay(history, addDays(today, -1))
  if (daysBetween(skippedDay, today) > 6 || !isReviewEligible(skippedDay, onboardingDay)) return null
  const week = reviewWeekFor(skippedDay)
  const record = weeks.find((entry) => entry.weekStart === week.weekStart)
  return record?.completedAt ? null : week
}

export type CatchUpInput = {
  week: ReviewWeek
  today: string
  weeks: readonly WeeklyAnswersRecord[]
  state: ReviewLocalState
  asksStrength: boolean
  asksSitting: boolean
  asksCigarettes: boolean
}

// One question a day, each offered once (12.1). Returns today's question, or null.
export const catchUpQuestionFor = ({ week, today, weeks, state, asksStrength, asksSitting, asksCigarettes }: CatchUpInput): CatchUpQuestion | null => {
  const saved = state.catchUp?.weekStart === week.weekStart ? state.catchUp : null
  if (saved?.today?.day === today) return saved.today.question === 'sitting' && !asksSitting ? null : saved.today.question
  const record = weeks.find((entry) => entry.weekStart === week.weekStart)
  const unanswered: CatchUpQuestion[] = [
    ...(record?.socialDays == null ? (['social'] as const) : []),
    ...(asksStrength && record?.strengthDays == null ? (['strength'] as const) : []),
    ...(asksSitting && record?.sittingHours == null && record?.tvHours == null ? (['sitting'] as const) : []),
    ...(asksCigarettes && record?.cigarettes == null ? (['cigarettes'] as const) : []),
  ]
  return unanswered.find((question) => !(saved?.offered ?? []).includes(question)) ?? null
}

export const withCatchUpOffered = (state: ReviewLocalState, weekStart: string, today: string, question: CatchUpQuestion): ReviewLocalState => {
  const saved = state.catchUp?.weekStart === weekStart ? state.catchUp : { weekStart, offered: [], today: null }
  return {
    ...state,
    catchUp: { weekStart, offered: [...new Set([...saved.offered, question])], today: { day: today, question } },
  }
}

// ---- Units -------------------------------------------------------------------------------------------------

// Regions that use pounds and inches for body measures.
const imperialRegions = new Set(['US', 'LR', 'MM'])

export const usesImperial = (region: string | null): boolean => region !== null && imperialRegions.has(region.toUpperCase())

export const poundsToKg = (pounds: number): number => pounds * 0.45359237

export const inchesToCm = (inches: number): number => inches * 2.54
