import { isBuilding, type PillarId, type PillarResult, type ScoreResult } from '@tothe100/core-scoring'
import { areasToAddConfig } from './consts'
import { focusPillarFor } from './firstScore'
import { daysBetween } from './homeState'
import type { MainFocus } from './onboardingAnswers'
import type { ReviewLocalState } from './weeklyReview'

// Areas to add (docs/design/home-and-pillars.md, "Areas to add: build spec" 1.1). Each of the 11 areas is measured, to add
// (one answer now would start it) or filling in. Home's card, the list screen and the count all read `areasToAdd`.

export type AreaItemId = 'activity' | 'tobacco' | 'strength' | 'healthNumbers' | 'closePeople' | 'alcohol' | 'body' | 'purpose'

// What an item asks, in order, one per screen. `tobacco` has its own follow-ups (`tobaccoFollowUps`). None for Activity:
// steps come from the phone.
export type AreaQuestion = 'tobacco' | 'strengthDays' | 'reading' | 'closePeople' | 'alcohol' | 'height' | 'weight' | 'purpose.0' | 'purpose.1'

export type AreaItem = { id: AreaItemId; pillar: PillarId; questions: readonly AreaQuestion[] }

export type AreasToAddContext = {
  result: ScoreResult
  mainFocus: MainFocus | null
  hasHeight: boolean
  // One that still counts.
  hasWeight: boolean
  isAlcoholAnswered: boolean
  // The strength question of the current review week has an answer. It counts from the review day, so until then the area
  // still looks not added.
  isStrengthAnswered: boolean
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

const canAddNow = (id: AreaItemId, pillar: PillarResult, { isAlcoholAnswered, isStrengthAnswered }: AreasToAddContext): boolean => {
  if (pillar.measured || pillar.level === 'quitPlan' || isBuilding(pillar)) return false
  if (id === 'alcohol') return !isAlcoholAnswered
  if (id === 'strength') return !isStrengthAnswered
  return true
}

export type AreasToAddGroups = {
  // The area of the main focus first, then by area points.
  items: AreaItem[]
  // "Filling in over time" (A3): every other area that isn't measured.
  fillingIn: PillarId[]
}

export const areasToAdd = (context: AreasToAddContext): AreasToAddGroups => {
  const { pillars } = context.result
  const items = itemOrder.flatMap(({ id, pillar: pillarId }): AreaItem[] => {
    const pillar = pillars.find((entry) => entry.id === pillarId)
    return pillar && canAddNow(id, pillar, context) ? [{ id, pillar: pillarId, questions: questionsFor(id, context) }] : []
  })
  const first = context.mainFocus ? focusPillarFor[context.mainFocus] : null
  const listed = new Set(items.map((item) => item.pillar))
  return {
    items: [...items.filter((item) => item.pillar === first), ...items.filter((item) => item.pillar !== first)],
    fillingIn: pillars.filter((pillar) => !pillar.measured && !listed.has(pillar.id)).map((pillar) => pillar.id),
  }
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
  items.find((item) => !(hideWeight && item.id === 'body') && !isPutOff(putOff, item.id, today)) ?? null

export const withItemPutOff = (state: ReviewLocalState, id: AreaItemId, today: string): ReviewLocalState => ({
  ...state,
  areasPutOff: { ...state.areasPutOff, [id]: today },
})
