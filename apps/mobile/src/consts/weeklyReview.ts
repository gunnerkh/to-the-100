import type { SupportedLanguage, TranslationKey } from '@tothe100/core-i18n'
import type { FocusCheck, PillarId } from '@tothe100/core-scoring'

// Weekly review config (docs/design/weekly-review.md, Build notes "Config"). Scoring windows and validity live in
// core-scoring (currentScoringConfig.freshness, fitness.automaticWindowDays); these are the review's own display rules.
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
  // Step 1 waits at most this long for the last weekly score (its trend), then opens with the number alone (Hirao, #447).
  weeklyScoreWaitMs: 3_000,
  // The time on the step line of step 1 (minutes).
  minutes: { normal: 1, monthly: 2, quarterly: 4 },
} as const

// "Not now" on Home's "Areas to add" card, and the health readings (home-and-pillars A1, A2). `readingsCount`: health
// readings are part of the score. False until the blood pressure rule is decided (2g); the saved-reading line and the
// place of Health numbers in the list go with it.
export const areasToAddConfig: { notNowDays: number; readingsCount: boolean } = { notNowDays: 14, readingsCount: false }

// Kg and cm (Dr. Fatima's step 1 rulings, 3.1). `accepted`: outside it a number is refused. `unasked`: outside it the app
// asks "Is this right?"; also for a weight further than `lastWeightShare` from the last one of `lastWeightDays`.
export const measureLimits = {
  height: { accepted: { min: 50, max: 260 }, unasked: { min: 130, max: 210 } },
  weight: { accepted: { min: 20, max: 400 }, unasked: { min: 35, max: 200 } },
  waist: { accepted: { min: 30, max: 250 }, unasked: { min: 50, max: 180 } },
  lastWeightDays: 90,
  lastWeightShare: 0.25,
} as const

// The age reached this year (rulings 3.1): 18 asks "Are you 18 or older?", under it is refused.
export const birthYearLimits = { adult: 18, oldestUnasked: 100, oldest: 120 } as const

export type MeasureKind = 'height' | 'weight' | 'waist'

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
  // 1 to 7. A 1-day target is a one-off idea (weekly review 8.1, focus-detail 10.2): only the ids in `oneOffFocusIdeaIds`.
  targetDays: number
  // How a day counts (Hirao's FocusCheck, focus-detail 10.1). Every idea also has "Done today".
  check: FocusCheck
  // Filtered out for wheelchair users (step ideas) and for shift or night work (after-lunch ideas), section 8.
  usesSteps?: boolean
  afterLunch?: boolean
}

type IdeaOptions = Pick<FocusIdea, 'usesSteps' | 'afterLunch'> & { check?: FocusCheck }

const tapCheck: FocusCheck = { type: 'tap' }

const idea = (pillar: PillarId, name: string, targetDays: number, { check = tapCheck, ...flags }: IdeaOptions = {}): FocusIdea => ({
  id: `${pillar}.${name}`,
  pillar,
  labelKey: `focusIdea.${pillar}.${name}` as TranslationKey,
  targetDays,
  check,
  ...flags,
})

// The one automatic idea in Version 1 (focus-detail 10.2 row 2; Dr. Fatima 5.3). The English label carries the same
// number as plain text, checked by a content test.
export const focusStepsAtLeast = 7000

// Dr. Fatima's alcohol guard (self-harm sheet rulings 5.4, compliance 6.4; line signed 12 Dec 2026, rulings 5.5, D4; RF-146):
// drinks on 6 or 7 of 7 check-in days, answered or logged with Snap or say (RF-147). The rules are in focusDays.ts:
// `drinkDayOf` (one day), `needsAlcoholCautionFor` (the note) and `canOfferAlcoholFreeDayFor` (the idea).
// TODO(Sulaman): our own three drinking questions join both once they are built.
export const alcoholCaution = { windowDays: 7, minDrinkDays: 6, freeDayIdeaId: 'alcohol.oneMoreFreeDay' } as const

// The one-off ideas (target 1, tap): weekly review 8.1 as changed by focus-detail 10.2. The content test fails the build
// on any other 1-day target. `smokeFree.tellSomeone` was dropped, not reworded (Dr. Fatima, 18 Dec 2026, #405; 8.2).
export const oneOffFocusIdeaIds = [
  'smokeFree.smokeFreeHome',
  'smokeFree.cravingPlan',
  'healthNumbers.bookCheck',
  'familyFriends.trySomething',
  'purpose.lookForward',
] as const

// Draft focus library until core-content exists (scoring spec 9, "content file"); targets and checks from focus-detail
// 10.2 (Halimat and Kataoka, WR12; Dr. Fatima's sign-off 5.3-5.4). Order inside an area is the offer order.
// `healthNumbers.bloodPressure` and `.writeDown` are held until F7 (10.2 rows 13 and 15); their strings stay.
export const focusLibrary: readonly FocusIdea[] = [
  idea('activity', 'walkAfterDinner', 5, { usesSteps: true }),
  idea('activity', 'steps', 5, { usesSteps: true, check: { type: 'automatic', measure: { kind: 'steps', atLeast: focusStepsAtLeast } } }),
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
  idea('familyFriends', 'meetSomeone', 2),
  idea('familyFriends', 'trySomething', 1),
  // "An alcohol-free day", target 2 (10.2 row 9). Offered only while `canOfferAlcoholFreeDay`; no Alcohol idea
  // for someone who didn't say they drink (RF-146): `isOfferedIdea`.
  idea('alcohol', 'oneMoreFreeDay', 2),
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
  idea('healthNumbers', 'bookCheck', 1),
  // Only for vape-only and former users (Dr. Fatima, 18 Dec 2026, weekly review 8.2): `ideasFor`.
  idea('smokeFree', 'cravingPlan', 1),
  // F8: offered only when someone smokes at home (pillar-detail 11; `ideasFor`, focus-detail 10.4 item 2).
  idea('smokeFree', 'smokeFreeHome', 1),
]

// Weekly review 8.2: offered only when the tobacco status is vape-only or former.
export const cravingPlanIdeaId = 'smokeFree.cravingPlan'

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
