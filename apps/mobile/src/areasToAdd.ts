import type { TranslationKey } from '@tothe100/core-i18n'
import { isBuilding, type PillarId, type PillarResult, type ScoreResult } from '@tothe100/core-scoring'
import { areasToAddConfig } from './consts'
import { countsAtOnce, focusPillarFor, minimumAreasForNumber } from './firstScore'
import { healthScreenFor, type HealthLink } from './healthAccess'
import { daysBetween } from './homeState'
import type { AlcoholAnswer, MainFocus } from './onboardingAnswers'
import type { ReviewLocalState } from './weeklyReview'

// Areas to add (docs/design/home-and-pillars.md, "Areas to add: build spec" 1.1). Each of the 11 areas is measured, to add
// (one answer now would start it) or filling in. Home's card, the list screen and the count all read `areasToAdd`.

export type AreaItemId = 'activity' | 'tobacco' | 'strength' | 'healthNumbers' | 'closePeople' | 'alcohol' | 'body' | 'purpose'

// What an item asks, in order, one per screen. `tobacco` has its own follow-ups (`tobaccoFollowUps`). None for Activity:
// steps come from the phone, and its question about a wheelchair stands on the area page.
export type AreaQuestion = 'tobacco' | 'strengthDays' | 'reading' | 'closePeople' | 'alcohol' | 'height' | 'weight' | 'purpose.0' | 'purpose.1'

/**
 * True for Activity while steps don't count for this person: "Yes" to the wheelchair question, or no answer (scoring spec
 * 6.1). The engine then gives no progress, because no number of step days measures it.
 */
export const isActivityWithoutSteps = ({ id, measured, progress }: PillarResult): boolean => id === 'activity' && !measured && progress === null

export type AreaItem = {
  id: AreaItemId
  pillar: PillarId
  questions: readonly AreaQuestion[]
  // May be the list's first card and Home's suggestion. Never Activity while its button leads nowhere, nor Health numbers
  // before there is a score: someone told "Add 1 more to see your score" could add a reading that doesn't count and still
  // see none (Dr. Fatima, step 1 ruling 5.7).
  canLead: boolean
}

// The last part of the link: /add/<question>. `weight` asks the height first when it is missing too.
export const entryQuestions = ['strength', 'closePeople', 'groups', 'purpose', 'weight', 'height', 'waist', 'tobacco', 'alcohol'] as const

export type EntryQuestion = (typeof entryQuestions)[number]

export const isEntryQuestion = (value: unknown): value is EntryQuestion => entryQuestions.some((question) => question === value)

// Weekly review answers that stop counting after some months (scoring spec 5). The tobacco answer has its own row.
export const expiringAnswers = ['purpose', 'close_people', 'groups', 'weight', 'waist'] as const

export type ExpiringAnswer = (typeof expiringAnswers)[number]

export type AreaAnswers = {
  hasHeight: boolean
  // One that still counts.
  hasWeight: boolean
  hasWaist: boolean
  alcohol: AlcoholAnswer | null
  // Null: not answered.
  wheelchair: boolean | null
  // The strength question of the current review week has an answer.
  isStrengthAnswered: boolean
  // Today is that week's review day, so its answers count.
  isReviewDay: boolean
  // A reading from the last 12 months that isn't left out, whatever the answer about the doctor's target.
  hasSavedReading: boolean
  // The day of the newest answer, when it is too old to count.
  expiredOn: Partial<Record<ExpiringAnswer | 'tobacco', string>>
}

export type AreasToAddContext = AreaAnswers & {
  result: ScoreResult
  mainFocus: MainFocus | null
  // Whether this phone is connected to Apple Health or Health Connect. Activity has a button to offer either way, but not on
  // a phone that can't share health data, or before that is known (null).
  healthLink: HealthLink | null
}

// By area points, largest first (A1).
const itemOrder: readonly { id: AreaItemId; pillar: PillarId }[] = [
  { id: 'activity', pillar: 'activity' },
  { id: 'tobacco', pillar: 'smokeFree' },
  { id: 'strength', pillar: 'fitness' },
  { id: 'healthNumbers', pillar: 'healthNumbers' },
  { id: 'closePeople', pillar: 'familyFriends' },
  { id: 'alcohol', pillar: 'alcohol' },
  { id: 'body', pillar: 'body' },
  { id: 'purpose', pillar: 'purpose' },
]

const bodyQuestions = (hasHeight: boolean, hasWeight: boolean): AreaQuestion[] => {
  if (hasHeight) return ['weight']
  return hasWeight ? ['height'] : ['height', 'weight']
}

const questionsFor = (id: AreaItemId, { hasHeight, hasWeight }: AreasToAddContext): readonly AreaQuestion[] => {
  switch (id) {
    case 'activity':
      return []
    case 'tobacco':
      return ['tobacco']
    case 'strength':
      return ['strengthDays']
    case 'healthNumbers':
      return ['reading']
    case 'closePeople':
      return ['closePeople']
    case 'alcohol':
      return ['alcohol']
    case 'body':
      return bodyQuestions(hasHeight, hasWeight)
    case 'purpose':
      return ['purpose.0', 'purpose.1']
  }
}

const canAddNow = (id: AreaItemId, pillar: PillarResult, { alcohol, wheelchair, isStrengthAnswered, hasSavedReading }: AreasToAddContext): boolean => {
  if (pillar.measured || pillar.level === 'quitPlan' || isBuilding(pillar)) return false
  if (id === 'activity') return wheelchair !== true
  if (id === 'alcohol') return alcohol === null
  if (id === 'strength') return !isStrengthAnswered
  if (id === 'healthNumbers') return !hasSavedReading
  return true
}

const canLeadWith = (id: AreaItemId, { healthLink, result, wheelchair }: AreasToAddContext): boolean => {
  if (id === 'healthNumbers') return result.measuredCount >= minimumAreasForNumber
  // Without an answer the button leads to the question, which adds nothing on a phone that can't share health data.
  if (id === 'activity') return wheelchair === null ? healthLink !== 'unsupported' : healthScreenFor(healthLink) !== null
  return true
}

const firstBy = <Item>(items: readonly Item[], isFirst: (item: Item) => boolean): Item[] => [
  ...items.filter(isFirst),
  ...items.filter((item) => !isFirst(item)),
]

export type AreasToAddGroups = {
  // Until there is a score, the areas one answer measures come first. Inside each half the area of the main focus comes
  // first, then by area points. An item that can't lead is never first while another can.
  items: AreaItem[]
  // "Filling in over time" (A3): every other area that isn't measured. Never Activity while steps don't count.
  fillingIn: PillarId[]
}

export const areasToAdd = (context: AreasToAddContext): AreasToAddGroups => {
  const { pillars, measuredCount } = context.result
  const byPoints = itemOrder.flatMap(({ id, pillar: pillarId }): AreaItem[] => {
    const pillar = pillars.find((entry) => entry.id === pillarId)
    if (!pillar || !canAddNow(id, pillar, context)) return []
    return [{ id, pillar: pillarId, questions: questionsFor(id, context), canLead: canLeadWith(id, context) }]
  })
  const focusPillar = context.mainFocus ? focusPillarFor[context.mainFocus] : null
  const byFocus = firstBy(byPoints, (item) => item.pillar === focusPillar)
  const ordered = measuredCount < minimumAreasForNumber ? firstBy(byFocus, (item) => countsAtOnce(item.pillar)) : byFocus
  const lead = ordered.find((item) => item.canLead)
  const listed = new Set(byPoints.map((item) => item.pillar))
  return {
    items: firstBy(ordered, (item) => item === lead),
    fillingIn: pillars.filter((pillar) => !pillar.measured && !listed.has(pillar.id) && !isActivityWithoutSteps(pillar)).map((pillar) => pillar.id),
  }
}

/**
 * The line of an area that has something saved but isn't measured right now, or null (A1, "Answered, but not measured
 * yet"). It replaces every "so far" and "not added" text of that area.
 */
export const savedLineFor = (pillar: PillarResult, { alcohol, isStrengthAnswered, isReviewDay, hasSavedReading }: AreaAnswers): TranslationKey | null => {
  if (pillar.measured) return null
  if (pillar.id === 'healthNumbers') return hasSavedReading ? 'pillar.healthNumbers.savedNotCounted' : null
  if (pillar.id === 'fitness') return isStrengthAnswered && !isReviewDay ? 'pillar.fitness.countsFromReview' : null
  if (pillar.id === 'alcohol') return alcohol === 'noOrRarely' ? 'pillar.alcohol.updatesItself' : null
  return null
}

/**
 * True for an area that has something saved but isn't measured right now, for the level line, Points and Home's label.
 * Wider than `savedLineFor`: with only a left-out blood sugar reading the area stays in Areas to add, with its next step.
 */
export const isSavedNotMeasured = (pillar: PillarResult, answers: AreaAnswers & { hasLeftOutReading: boolean }): boolean =>
  savedLineFor(pillar, answers) !== null || (pillar.id === 'healthNumbers' && !pillar.measured && answers.hasLeftOutReading)

// ---- Lines and questions ------------------------------------------------------------------------------------

export type AreaEntry = { lineKey: TranslationKey; question: EntryQuestion }

/** The one question that adds this area, with its line: the same on the area page, in the list and on Home. Null: none. */
export const entryFor = (pillar: PillarId, { hasHeight, hasWeight, alcohol }: AreaAnswers): AreaEntry | null => {
  switch (pillar) {
    case 'smokeFree':
      return { lineKey: 'pillar.smokeFree.add', question: 'tobacco' }
    case 'fitness':
      return { lineKey: 'pillar.fitness.add', question: 'strength' }
    case 'familyFriends':
      return { lineKey: 'pillar.familyFriends.add', question: 'closePeople' }
    case 'purpose':
      return { lineKey: 'pillar.purpose.add', question: 'purpose' }
    case 'alcohol':
      return alcohol === null ? { lineKey: 'pillar.alcohol.addQuestion', question: 'alcohol' } : null
    case 'body':
      if (hasHeight) return { lineKey: 'pillar.body.add', question: 'weight' }
      return hasWeight ? { lineKey: 'pillar.body.addHeight', question: 'height' } : { lineKey: 'pillar.body.addWithHeight', question: 'weight' }
    default:
      return null
  }
}

// The answer an item replaces. A weight without the height needs both, so the item says so instead.
const expiredOnFor = (id: AreaItemId, { expiredOn, hasHeight }: AreaAnswers): string | undefined => {
  if (id === 'tobacco') return expiredOn.tobacco
  if (id === 'purpose') return expiredOn.purpose
  if (id === 'closePeople') return expiredOn.close_people
  return id === 'body' && hasHeight ? expiredOn.weight : undefined
}

// `expiredOn`: "Last added {monthYear}. You can add a new one."
export type ItemLine = { expiredOn: string } | { key: TranslationKey }

export const itemLineFor = ({ id, pillar }: AreaItem, answers: AreaAnswers, bloodSugarLeftOut: boolean): ItemLine => {
  if (id === 'healthNumbers') return { key: bloodSugarLeftOut ? 'areasToAdd.line.healthNumbersNoSugar' : 'areasToAdd.line.healthNumbers' }
  if (id === 'activity' && answers.wheelchair === null) return { key: 'pillar.activity.addQuestion' }
  const expiredOn = expiredOnFor(id, answers)
  if (expiredOn !== undefined) return { expiredOn }
  return { key: entryFor(pillar, answers)?.lineKey ?? 'pillar.activity.add' }
}

// `area`: Activity's question about a wheelchair, on its page.
export type ItemLink = { to: 'area'; pillar: PillarId } | { to: 'addQuestion'; question: EntryQuestion } | { to: 'healthNumberEntry'; number: null } | { to: 'connectHealth' } | { to: 'connectedData' }

/** Where an item's button leads. Null for Activity on a phone that can't share health data, or before that is known. */
export const itemLinkFor = ({ id, pillar }: AreaItem, answers: AreaAnswers, healthLink: HealthLink | null): ItemLink | null => {
  if (id === 'healthNumbers') return { to: 'healthNumberEntry', number: null }
  if (id === 'activity') {
    if (answers.wheelchair === null) return { to: 'area', pillar }
    const to = healthScreenFor(healthLink)
    return to && { to }
  }
  const entry = entryFor(pillar, answers)
  return entry && { to: 'addQuestion', question: entry.question }
}

// ---- "Not now" (A2) ----------------------------------------------------------------------------------------

const isPutOff = (putOff: ReviewLocalState['areasPutOff'], id: AreaItemId, today: string): boolean => {
  const day = putOff[id]
  if (day === undefined) return false
  const days = daysBetween(day, today)
  // A day in the future comes from a phone clock that was wrong.
  return days >= 0 && days < areasToAddConfig.notNowDays
}

export type SuggestionContext = { putOff: ReviewLocalState['areasPutOff']; today: string; hideWeight: boolean }

/**
 * What Home's card suggests: the first item that isn't put off, or null (the card hides). Never Body while weight numbers
 * are hidden (Dr. Fatima, step 1 ruling 1).
 */
export const suggestedItem = (items: readonly AreaItem[], { putOff, today, hideWeight }: SuggestionContext): AreaItem | null =>
  items.find((item) => item.canLead && !(hideWeight && item.id === 'body') && !isPutOff(putOff, item.id, today)) ?? null

export const withItemPutOff = (state: ReviewLocalState, id: AreaItemId, today: string): ReviewLocalState => ({
  ...state,
  areasPutOff: { ...state.areasPutOff, [id]: today },
})
