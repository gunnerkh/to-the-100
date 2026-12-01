import type { SupportedLanguage, TranslationKey } from '@tothe100/core-i18n'
import type { PillarId } from '@tothe100/core-scoring'

// Weekly review config (docs/design/weekly-review.md, Build notes "Config"). Scoring windows and validity live in
// core-scoring (scoringConfigV1.freshness, fitness.automaticWindowDays); these are the review's own display rules.
export const weeklyReviewConfig = {
  autoAdvanceMs: 300,
  catchUpBelowCheckInDays: 4,
  catchUpMaxDays: 6,
  smartScaleWindowDays: 35,
  weightDueAfterDays: 28,
  quarterlyEveryWeeks: 13,
  purposeDueAfterWeeks: 10,
  closePeopleDueAfterWeeks: 22,
  groupsDueAfterWeeks: 22,
  waistDueAfterWeeks: 22,
  // Once shown, the quit offer isn't shown again for 4 weeks (Dr. Fatima F3); compare with the last 8 weeks.
  quitOfferHideWeeks: 4,
  quitOfferCompareWeeks: 8,
  teaserPerMonth: 1,
  reviewDayChangeMinDays: 4,
  // Architecture 5.3.4, H8: Home's focus is the latest live row that started on or before today, at most 10 days back.
  focusWeekMaxDays: 10,
  // The time on the step line of step 1 (minutes).
  minutes: { normal: 1, monthly: 2, quarterly: 4 },
} as const

// WHO-5 is off in every language until the licence and the validated translation are confirmed
// (licence-requests.md; Dr. Fatima F1: AZ stays off at launch). Turning a language on needs the licensed text in core-i18n.
export const who5Enabled: Record<SupportedLanguage, boolean> = { en: false, az: false, ja: false }

export type ReviewStepperId = 'socialDays' | 'strengthDays' | 'sittingHours' | 'tvHours' | 'cigarettes'

export type ReviewStepperConfig = { min: number; max: number; step: number; start: number }

// Section 5.7. Cigarettes start at the last answer, else the onboarding count, else 10 (the app passes it).
export const reviewSteppers: Record<ReviewStepperId, ReviewStepperConfig> = {
  socialDays: { min: 0, max: 7, step: 1, start: 3 },
  strengthDays: { min: 0, max: 7, step: 1, start: 1 },
  sittingHours: { min: 0, max: 16, step: 0.5, start: 4 },
  tvHours: { min: 0, max: 16, step: 0.5, start: 2 },
  cigarettes: { min: 0, max: 99, step: 1, start: 10 },
}

// Section 5.1: stored ids, never translated.
export const typicalDayOptions = [
  { value: 'mostlySitting', labelKey: 'weeklyReview.typicalDay.sitting' },
  { value: 'onFeet', labelKey: 'weeklyReview.typicalDay.onFeet' },
  { value: 'physicalWork', labelKey: 'weeklyReview.typicalDay.physical' },
  { value: 'shiftWork', labelKey: 'weeklyReview.typicalDay.shift' },
  { value: 'notWorking', labelKey: 'weeklyReview.typicalDay.notWorking' },
] as const satisfies readonly { value: string; labelKey: TranslationKey }[]

export type TypicalDay = (typeof typicalDayOptions)[number]['value']

// Section 5.2 follow-up: call_share 0, 0.5, 1 (H1).
export const callShareOptions = [
  { value: 0, id: 'inPerson', labelKey: 'weeklyReview.q.inPerson' },
  { value: 0.5, id: 'half', labelKey: 'weeklyReview.q.halfAndHalf' },
  { value: 1, id: 'byPhone', labelKey: 'weeklyReview.q.byPhone' },
] as const satisfies readonly { value: number; id: string; labelKey: TranslationKey }[]

// WHO-5 answers in the official order, top to bottom: 5 ("All of the time") down to 0 (Dr. Fatima F1).
export const who5AnswerOptions = [
  { value: 5, labelKey: 'weeklyReview.who5.answer5' },
  { value: 4, labelKey: 'weeklyReview.who5.answer4' },
  { value: 3, labelKey: 'weeklyReview.who5.answer3' },
  { value: 2, labelKey: 'weeklyReview.who5.answer2' },
  { value: 1, labelKey: 'weeklyReview.who5.answer1' },
  { value: 0, labelKey: 'weeklyReview.who5.answer0' },
] as const satisfies readonly { value: number; labelKey: TranslationKey }[]

export const who5StatementKeys = [
  'weeklyReview.who5.statement1',
  'weeklyReview.who5.statement2',
  'weeklyReview.who5.statement3',
  'weeklyReview.who5.statement4',
  'weeklyReview.who5.statement5',
] as const satisfies readonly TranslationKey[]

// Purpose, stored 1-4 (Dr. Fatima F5).
export const purposeAnswerOptions = [
  { value: 1, labelKey: 'weeklyReview.quarterly.purposeAnswer1' },
  { value: 2, labelKey: 'weeklyReview.quarterly.purposeAnswer2' },
  { value: 3, labelKey: 'weeklyReview.quarterly.purposeAnswer3' },
  { value: 4, labelKey: 'weeklyReview.quarterly.purposeAnswer4' },
] as const satisfies readonly { value: number; labelKey: TranslationKey }[]

export const purposeStatementKeys = ['weeklyReview.quarterly.purpose1', 'weeklyReview.quarterly.purpose2'] as const satisfies readonly TranslationKey[]

// Close people, stored as the lower end of the band (scoring 6.7).
export const reviewClosePeopleOptions = [
  { value: 0, id: '0', labelKey: 'weeklyReview.quarterly.closePeople0' },
  { value: 1, id: '1to2', labelKey: 'weeklyReview.quarterly.closePeople1to2' },
  { value: 3, id: '3to5', labelKey: 'weeklyReview.quarterly.closePeople3to5' },
  { value: 6, id: '6plus', labelKey: 'weeklyReview.quarterly.closePeople6plus' },
] as const satisfies readonly { value: number; id: string; labelKey: TranslationKey }[]

export type FocusIdea = {
  // Stored in focus.action (≤ 64 characters): "<pillar>.<idea>".
  id: string
  pillar: PillarId
  labelKey: TranslationKey
  targetDays: number
  // Filtered out for wheelchair users (step ideas) and for shift or night work (after-lunch ideas), section 8.
  usesSteps?: boolean
  afterLunch?: boolean
}

const idea = (pillar: PillarId, name: string, targetDays: number, flags: Pick<FocusIdea, 'usesSteps' | 'afterLunch'> = {}): FocusIdea => ({
  id: `${pillar}.${name}`,
  pillar,
  labelKey: `focusIdea.${pillar}.${name}` as TranslationKey,
  targetDays,
  ...flags,
})

// TODO(Halimat, Dr. Fatima): draft focus library until core-content exists (scoring spec 9, "content file").
// Target days are drafts too; K6 counting (focus detail, "Done today") is not built yet.
export const focusLibrary: readonly FocusIdea[] = [
  idea('activity', 'walkAfterDinner', 5, { usesSteps: true }),
  idea('activity', 'walkAfterLunch', 5, { usesSteps: true, afterLunch: true }),
  idea('activity', 'moveEveryHour', 5),
  idea('food', 'vegetablesTwice', 5),
  idea('food', 'fruitSnack', 5),
  idea('food', 'waterNotSugary', 5),
  idea('fitness', 'strengthTwice', 2),
  idea('fitness', 'chairStands', 5),
  idea('fitness', 'gardening', 2),
  idea('sleep', 'sameBedtime', 5),
  idea('sleep', 'screensOff', 5),
  idea('sleep', 'morningLight', 5),
  idea('familyFriends', 'callSomeone', 2),
  idea('familyFriends', 'meetSomeone', 1),
  idea('familyFriends', 'trySomething', 1),
  idea('alcohol', 'oneMoreFreeDay', 1),
  idea('alcohol', 'smallerGlass', 3),
  idea('alcohol', 'waterBetween', 3),
  idea('body', 'halfPlateVegetables', 5),
  idea('body', 'eatSlowly', 5),
  idea('body', 'walkAfterMeal', 5, { usesSteps: true }),
  idea('mood', 'quietMinutes', 5),
  idea('mood', 'outdoors', 5),
  idea('mood', 'goodThing', 5),
  idea('purpose', 'enjoyTime', 3),
  idea('purpose', 'helpSomeone', 2),
  idea('purpose', 'lookForward', 1),
  idea('healthNumbers', 'bloodPressure', 1),
  idea('healthNumbers', 'bookCheck', 1),
  idea('healthNumbers', 'writeDown', 1),
  idea('smokeFree', 'cravingPlan', 1),
  // F8: a one-off idea with a 1-day target, offered only when someone smokes at home (pillar-detail 11)
  idea('smokeFree', 'smokeFreeHome', 1),
  idea('smokeFree', 'tellSomeone', 1),
]

export const focusIdeaById = (id: string): FocusIdea | undefined => focusLibrary.find((entry) => entry.id === id)

// Home's group order (Physical, Daily habits, Mind and people, Health numbers), for "Choose an area".
export const areaPickerOrder: readonly PillarId[] = [
  'activity',
  'fitness',
  'sleep',
  'body',
  'food',
  'smokeFree',
  'alcohol',
  'mood',
  'familyFriends',
  'purpose',
  'healthNumbers',
]
