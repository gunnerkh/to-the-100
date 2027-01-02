import { checkInDayFor, combinePillars, levelFor, currentScoringConfig, type PillarFractionMap, type PillarId, type ScoreResult } from '@tothe100/core-scoring'
import type { CheckInAnswers, HealthWeight, TargetRangeRowAnswer, WeeklyAnswers } from '@tothe100/platform-storage'
import { addDays, dateOf } from './checkInAnswers'
import { reviewDayOptions } from './consts'
import { emptyBaseline, emptyDrinking, emptyTobacco, type OnboardingAnswers, type ReviewDay } from './onboardingAnswers'
import { historyFromSetup } from './reviewDays'
import { scoreForDay, type DayScoringSources } from './scoreSnapshots'
import type { TobaccoRowValues } from './quitPlan'
import { lastReviewDayBefore } from './scoreTrend'

// Development-only test data for the Maestro flows (docs/qa/e2e.md, "Seed link"):
//   tothe100://debug/seed-home?scenario=sixAreas
// writes local records so a simulator reaches a Home state that needs several days of check-ins. It runs only when
// BOTH are true:
//   - `__DEV__` (a development build; false in every release build), and
//   - the build-time flag EXPO_PUBLIC_E2E_SEED=1 (Metro inlines it when it bundles, so a build without it has "").
// Anything else and the link opens Home without touching the data.

export type SeedFlags = {
  isDev: boolean
  // The value of EXPO_PUBLIC_E2E_SEED when the JavaScript was bundled.
  seedFlag: string | undefined
}

export const seedFlagValue = '1'

/** True only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1. */
export const isDebugSeedEnabled = ({ isDev, seedFlag }: SeedFlags): boolean => isDev && seedFlag === seedFlagValue

// Read where it is used, as a plain `process.env.EXPO_PUBLIC_...` member: that is the form Expo inlines at build time.
export const appSeedFlags = (): SeedFlags => ({ isDev: __DEV__, seedFlag: process.env.EXPO_PUBLIC_E2E_SEED })

export type SeedDay = {
  // Days before the check-in day: 0 is today, 3 is three days ago.
  daysAgo: number
  // A confirmed night (23:00 to 07:00) for that morning.
  sleep: boolean
  answers: Partial<CheckInAnswers>
  done: boolean
}

export type SeedScenario = {
  // Merged into the onboarding answers that are already stored.
  onboarding: Partial<OnboardingAnswers>
  // Stored as a new consent decision (score and health data). True for every scenario that shows a score.
  healthConsent: boolean
  days: SeedDay[]
  // Only the review scenarios (`reviewDay`, `monthlyReviewDue`, `monthlyReviewDueHideWeight`, `reviewDayTrendDown`,
  // `reviewDayAreaAdded`): the user's review day;
  // the app's clock moves forward to the next one (devClock.ts), and onboarding is moved back so that it finished
  // `onboardingDaysAgo` days before that day. Every other scenario sets the clock back to the real time and leaves the
  // onboarding day alone.
  reviewDay?: { day: ReviewDay; onboardingDaysAgo: number }
  // Only the Home trend scenarios (score display rules rows 4b, 7 and 8; RF-23). Onboarding is moved `onboardingDaysAgo`
  // days back (the 7 baseline days are over), and `row` is the score row the seed writes for the last review day before
  // today, after the check-ins, through the app's score snapshot store. Without `reviewDay` the clock is not moved and
  // the review day is picked from the real weekday (`trendReviewDayFor`, 2 to 6 days back). With `reviewDay` too (the
  // weekly review trend scenarios), today is the review day (the moved clock) and the row is for the review day a
  // week back; both `onboardingDaysAgo` are then the same.
  trend?: { row: SeedTrendRow; onboardingDaysAgo: number }
  // Only the Progress scenarios (docs/design/home-and-pillars.md, Progress tab): made-up scores of the review days before the
  // last one, oldest first, null for a week without a score. They stay as written: the app scores no day again that is more
  // than 7 days back. The last review day, 2 to 6 days back (`trendReviewDayFor`), gets the score its own answers give.
  // Onboarding is moved to the first day of the oldest week.
  earlierWeeks?: readonly (number | null)[]
  // The focus and the weekly answers of some of those weeks, for the pictures of an opened week. `weeksBefore` the last
  // review day: from 4 on, so the answers are too old for the newest score.
  weekDetails?: readonly SeedWeekDetails[]
  // Weights as if this phone had copied them from the health app (2i). No build may read weights yet, so only the seed can
  // bring them. Every other scenario writes none.
  healthWeights?: { daysAgo: number; kg: number }[]
  // Blood pressures, oldest first, for the pictures of 2b (health-numbers 6.1 and 7.1). Nothing imports them yet, so only the
  // seed can bring one from the health app. Every other scenario writes none.
  bloodPressures?: SeedBloodPressure[]
}

// `doneDays`: the first days of the week, each marked by hand. `fractions`: areas of its row that differ from the last week's;
// the score stays the made-up one.
export type SeedWeekDetails = { weeksBefore: number; focus: { pillar: PillarId; action: string; doneDays: number }; answers: Partial<WeeklyAnswers>; fractions?: PillarFractionMap }

// `otherPhone`: from the health app of another phone, so its numbers aren't here.
export type SeedBloodPressure = {
  from: 'typed' | 'healthApp' | 'otherPhone'
  daysAgo: number
  hour: number
  minute: number
  top: number
  bottom: number
  // Null only for one that isn't typed.
  answer: TargetRangeRowAnswer | null
}

/**
 * The last review day's daily score row, against today's score as the seed works it out from what is stored
 * (`seedTrendRowFor`):
 * - `change`: a row `change` points under today's score, with today's areas (row 7: "N higher", or "N lower" and
 *   "See why" when `change` is negative);
 * - `oldConfig`: a row from another scoring config, 30 points away from today. Home recalculates the day in memory
 *   (scoring spec 10), so the old number never shows; with the same check-ins every day that is "Same as last week";
 * - `none`: no row for the review day. Its own data has fewer than 6 areas, and the app never writes one
 *   for a past day, so Home shows the waiting line (row 4b). A row with today's score is written on the onboarding day instead: Home's
 *   baseline counts from the earliest row (RF-113 item 9), and with no earlier row today would be baseline day 1;
 * - `areas`: today's areas, with these pillars at these fractions on the review day. The row's score is what
 *   core-scoring's `combinePillars` gives for them (never a hand-set total), so Why your score moved (part 4) has real
 *   area moves to show. Every pillar named must be measured today (else it would be an added area, not a move);
 * - `areaAdded`: today's areas without `pillar` (row 8: an area added since the review day, so "See why" opens How
 *   your score works at What changed this week). Scored by `combinePillars` too; today needs 7 areas, so the row
 *   still has a number.
 */
export type SeedTrendRow =
  | { kind: 'change'; change: number }
  | { kind: 'oldConfig' }
  | { kind: 'none' }
  | { kind: 'areas'; fractions: PillarFractionMap }
  | { kind: 'areaAdded'; pillar: PillarId }

/** The config version of the `oldConfig` row: never a real one. */
export const seedOldConfigVersion = 'seed-old-config'

// Tobacco, alcohol, body and family and friends from onboarding: 4 areas (same as apps/mobile/src/home.test.tsx).
const fourAreasProfile: OnboardingAnswers['profile'] = { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false }

const fourAreas: Partial<OnboardingAnswers> = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'noOrRarely',
  profile: fourAreasProfile,
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}

const foodAnswers: Partial<CheckInAnswers> = { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }

const lastFourDays = [3, 2, 1, 0]

// The same 4 areas, but a drinker: the weekly review's "Fill in other days" then asks Alcohol too.
const fourAreasDrinker: Partial<OnboardingAnswers> = { ...fourAreas, alcohol: 'yes' }

// 128/82 typed 24 days ago with "Yes", as in the pictures (docs/design/step2-2026-12-27/readings-2.html, 19 to 24).
const typedPressure: SeedBloodPressure = { from: 'typed', daysAgo: 24, hour: 9, minute: 0, top: 128, bottom: 82, answer: 'yes' }
const lastWeekPressure: SeedBloodPressure = { from: 'healthApp', daysAgo: 8, hour: 7, minute: 55, top: 127, bottom: 81, answer: 'yes' }
const todayPressure: SeedBloodPressure = { from: 'healthApp', daysAgo: 0, hour: 8, minute: 40, top: 131, bottom: 84, answer: null }
const withPressures = (bloodPressures: SeedBloodPressure[]): SeedScenario => ({
  onboarding: fourAreas,
  healthConsent: true,
  days: lastFourDays.map((daysAgo) => ({ daysAgo, sleep: true, answers: daysAgo <= 2 ? foodAnswers : {}, done: false })),
  bloodPressures,
})

const monthlyReviewDue = (hideWeight: boolean): SeedScenario => ({
  onboarding: { ...fourAreas, profile: { ...fourAreasProfile, hideWeight } },
  healthConsent: true,
  days: [5, 4, 3, 2, 1].map((daysAgo) => ({ daysAgo, sleep: true, answers: foodAnswers, done: false })),
  reviewDay: { day: 'sun', onboardingDaysAgo: 35 },
})

// The Home trend scenarios: onboarding 10 days back, so the 7 baseline days are over. Steady data: the same sleep and
// food on each of the last 37 days, so the review day's 30-day window (at most 6 days back) holds the same check-ins
// as today's.
const steadyDays: SeedDay[] = Array.from({ length: 37 }, (_, index) => ({ daysAgo: 36 - index, sleep: true, answers: foodAnswers, done: false }))
const trendOnboardingDaysAgo = 10
// The steady data with a mood tap (4 of 5) every day too: Mood is a 7th area (8 taps in 30 days measure it).
const steadyDaysWithMood: SeedDay[] = steadyDays.map((day) => ({ ...day, answers: { ...day.answers, mood: 4 } }))
// The weekly review trend scenarios: today is the review day (Sunday, the moved clock), onboarding 10 days before it.
// The first review was the Sunday a week back (onboarding day 4), so today's is not the first one and step 1 shows
// Home's trend line; the row is written for that Sunday a week back, the day Home and step 1 compare with.
const reviewTrendDays = { reviewDay: { day: 'sun', onboardingDaysAgo: trendOnboardingDaysAgo } } as const

export const seedScenarios = {
  // 4 areas from onboarding, sleep on the last 4 mornings, food on the last 3 days: 6 of 11, the number shows.
  sixAreas: {
    onboarding: fourAreas,
    healthConsent: true,
    days: lastFourDays.map((daysAgo) => ({ daysAgo, sleep: true, answers: daysAgo <= 2 ? foodAnswers : {}, done: false })),
  },
  // 4 areas from onboarding and sleep on the last 4 mornings: 5 of 11, "add 1 more area".
  fiveAreas: {
    onboarding: fourAreas,
    healthConsent: true,
    days: lastFourDays.map((daysAgo) => ({ daysAgo, sleep: true, answers: {}, done: false })),
  },
  // Today's check-in answered (mood) and done; nothing else. For Home's "After Done" state without the sheet.
  checkInDone: {
    onboarding: fourAreas,
    healthConsent: true,
    days: [{ daysAgo: 0, sleep: false, answers: { mood: 4 }, done: true }],
  },
  // The first weekly review, on any real weekday (docs/qa/e2e.md, "Weekly review flows"): today is the review day
  // (Sunday, through the dev clock), onboarding finished 6 days before it, nothing answered in the review yet and no
  // focus. 4 areas from onboarding (non-smoker, drinker), and only 2 check-in days in the review week (sleep 2 days
  // ago, sleep and food yesterday), so the review offers "Fill in other days". The check-in onboarding itself may
  // have stored on the real day makes 3 at most, still under 4.
  reviewDay: {
    onboarding: fourAreasDrinker,
    healthConsent: true,
    days: [
      { daysAgo: 2, sleep: true, answers: {}, done: false },
      { daysAgo: 1, sleep: true, answers: foodAnswers, done: false },
    ],
    reviewDay: { day: 'sun', onboardingDaysAgo: 6 },
  },
  // MT-WR-08: a review past the first one with the monthly weight question due (weekly review 6, WR5). Onboarding
  // finished 35 days before the review day: the first review is weeks behind, the onboarding weight (75 kg) is older
  // than 28 days (weightDueAfterDays) and the 13-week quarterly block is not due yet. The seed has no weight from the health app, so the
  // question is asked; WHO-5 stays off in every language until the licence. Five check-in days in the review week
  // (sleep and food), so "Fill in other days" doesn't come first. Run on a fresh install: a weight typed in an earlier
  // review on this phone would make it not due.
  monthlyReviewDue: monthlyReviewDue(false),
  // The same with "Hide my weight" on (Persona C): after entering, only "Saved" shows, never the number.
  monthlyReviewDueHideWeight: monthlyReviewDue(true),
  // Home trend, row 7: "3 higher than last week", no "See why" (same areas as on the review day).
  trendUp: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    trend: { row: { kind: 'change', change: 3 }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // Home trend, row 7: "2 lower than last week" and "See why".
  trendDown: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    trend: { row: { kind: 'change', change: -2 }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // Home trend, row 7, with area moves for Why your score moved (part 4). Today (the steady data): Food 0.78, Family and
  // friends 0.75 (3 to 5 close people), Sleep 1, and Smoke-free, Alcohol and Body 1. On the review day Food was 0.89 and
  // Family and friends 1 (2 of 2), both lower now by whole points, and Sleep was 0.97, a rise under half a point (no
  // line). Out of the 56 weight measured: Family and friends 8 × 25 / 56 = 3.57, "4 lower"; Food 15 × 11 / 56 = 2.95,
  // "3 lower"; Sleep 8 × 3 / 56 = 0.43, none. Never Smoke-free or Body (the screen can skip them, 3.3). Home: "6 lower
  // than last week" (91 against 97) with "See why".
  trendDownAreas: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    trend: { row: { kind: 'areas', fractions: { food: 0.89, familyFriends: 1, sleep: 0.97 } }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // Home trend, row 4b: "First comparison after your review on <day>". The `sixAreas` check-ins (sleep on the last 4
  // mornings, food on the last 3 days), so today has 6 areas and the review day, 2 to 6 days back, at most 4 (no
  // number, so no row). Only on a fresh install: the seed adds data and never
  // removes any, so after another trend scenario the review day keeps that one's row and check-ins, and the seed stops
  // with its error instead (`checkWaitingReviewDay`).
  trendWaiting: {
    onboarding: fourAreas,
    healthConsent: true,
    days: lastFourDays.map((daysAgo) => ({ daysAgo, sleep: true, answers: daysAgo <= 2 ? foodAnswers : {}, done: false })),
    trend: { row: { kind: 'none' }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // Home trend after a scoring config change: the review day's row is from an old config and is recalculated in memory:
  // "Same as last week", never the old row's 30 points.
  trendOldConfig: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    trend: { row: { kind: 'oldConfig' }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // Weekly review step 1 with Home's trend (RF-23, #447; weekly review section 4): `trendDown` on the review day. The
  // review card shows on Home; step 1 says "2 lower than last week" with "See why", which opens Why your score moved
  // (row 7: no area added or paused). Every day of the review week has a check-in, so "Fill in other days" is not first.
  reviewDayTrendDown: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    ...reviewTrendDays,
    trend: { row: { kind: 'change', change: -2 }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // The same with an area added since last week (row 8): the steady data with a mood tap every day, so today has 7
  // areas, and the row a week back has the 6 without Mood. Step 1's "See why" opens How your score works at What
  // changed this week.
  reviewDayAreaAdded: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDaysWithMood,
    ...reviewTrendDays,
    trend: { row: { kind: 'areaAdded', pillar: 'mood' }, onboardingDaysAgo: trendOnboardingDaysAgo },
  },
  // Progress: eight weeks with one gap, and the newest, 91, from the steady data.
  historyEightWeeks: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    earlierWeeks: [78, 81, 80, null, 85, 84, 88],
    // progress.html, frame 5 (the week with 81) and frame 7 (the week without a score). Between them, the longest area name
    // and Smoke-free as "Quit plan". Areas without an answer are "—" in every week.
    weekDetails: [
      { weeksBefore: 6, focus: { pillar: 'activity', action: 'activity.walkAfterLunch', doneDays: 5 }, answers: { socialDays: 5, strengthDays: 2, sittingHours: 6, tvHours: 2 } },
      { weeksBefore: 5, focus: { pillar: 'fitness', action: 'fitness.strengthTwice', doneDays: 1 }, answers: { socialDays: 3, strengthDays: 1 }, fractions: { smokeFree: 0 } },
      { weeksBefore: 4, focus: { pillar: 'food', action: 'food.vegetablesTwice', doneDays: 3 }, answers: { socialDays: 4, strengthDays: 0 } },
    ],
  },
  // Progress: one week with a score, so the sentence and no chart.
  historyOneWeek: {
    onboarding: fourAreas,
    healthConsent: true,
    days: steadyDays,
    earlierWeeks: [],
  },
  // Me → Profile → Weight with two weights from the health app next to each other (docs/design/profile.md 6; Dr. Fatima,
  // 27 Dec 2026, section 5, condition 2). No weight from setup, or a third row would say "From setup". A drinker with none
  // of the three alcohol questions answered, so the same link serves the pictures of those pages. Fresh install with Health
  // never connected: once it is connected, the app's own reading keeps only the newest weight.
  healthWeights: {
    onboarding: { ...fourAreasDrinker, drinking: emptyDrinking, profile: { ...fourAreasProfile, weightKg: null } },
    healthConsent: true,
    days: [],
    healthWeights: [
      { daysAgo: 1, kg: 74.6 },
      { daysAgo: 4, kg: 75.2 },
    ],
  },
  // Blood pressure from the health app (2b), on top of `sixAreas`. Pictures 19, 21 and 22: typed, answered and not answered.
  bloodPressureImported: withPressures([typedPressure, lastWeekPressure, todayPressure]),
  // Picture 20: the typed "Yes" counts, and a newer one waits under it.
  bloodPressureAfterTyped: withPressures([typedPressure, todayPressure]),
  // Pictures 23 and 24: both read by another phone.
  bloodPressureElsewhere: withPressures([typedPressure, { ...lastWeekPressure, from: 'otherPhone' }, { ...todayPressure, from: 'otherPhone' }]),
  // The only reading there is, without an answer.
  bloodPressureFirst: withPressures([todayPressure]),
  // The same with a very high number: every screen has to look and say the same as with any other (rulings-2026-12-27.md 8.1).
  bloodPressureHighToday: withPressures([{ ...todayPressure, top: 190, bottom: 120 }]),
} satisfies Record<string, SeedScenario>

export type SeedScenarioName = keyof typeof seedScenarios

export const seedScenarioOf = (name: SeedScenarioName): SeedScenario => seedScenarios[name]

export const isSeedScenarioName = (value: unknown): value is SeedScenarioName =>
  typeof value === 'string' && Object.hasOwn(seedScenarios, value)

// A confirmed night for the morning of `day`: 23:00 the evening before to 07:00, local time (8 hours).
const sleepNightFor = (day: string): Pick<CheckInAnswers, 'sleepStart' | 'sleepEnd'> => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return {
    sleepStart: new Date(year, month - 1, date - 1, 23, 0).toISOString(),
    sleepEnd: new Date(year, month - 1, date, 7, 0).toISOString(),
  }
}

export type SeedRecord = { day: string; answers: Partial<CheckInAnswers>; doneAt: string | null }

/** The check-in records a scenario writes, for the check-in day `today` ("YYYY-MM-DD"), oldest first. */
export const seedRecordsFor = (name: SeedScenarioName, today: string, now: Date): SeedRecord[] =>
  seedScenarios[name].days.map(({ daysAgo, sleep, answers, done }) => {
    const day = addDays(today, -daysAgo)
    return { day, answers: { ...(sleep ? sleepNightFor(day) : {}), ...answers }, doneAt: done ? now.toISOString() : null }
  })

/** The health app weights a scenario writes, oldest first: the app takes a newer one only next to an older one. */
export const seedHealthWeightsFor = (name: SeedScenarioName, today: string): HealthWeight[] =>
  (seedScenarioOf(name).healthWeights ?? [])
    .map(({ daysAgo, kg }) => ({ day: addDays(today, -daysAgo), kg }))
    .sort((a, b) => a.day.localeCompare(b.day))

export type SeedReading = Omit<SeedBloodPressure, 'daysAgo' | 'hour' | 'minute'> & { measuredOn: string; measuredAt: string }

/** The blood pressures a scenario writes, oldest first, at the phone's local time. */
export const seedReadingsFor = (name: SeedScenarioName, today: string): SeedReading[] =>
  (seedScenarioOf(name).bloodPressures ?? []).map(({ daysAgo, hour, minute, ...reading }) => {
    const measuredOn = addDays(today, -daysAgo)
    const at = dateOf(measuredOn)
    at.setHours(hour, minute, 0, 0)
    return { ...reading, measuredOn, measuredAt: at.toISOString() }
  })

const weekdayOf = (day: ReviewDay): number => reviewDayOptions.find((option) => option.value === day)?.weekday ?? 0

/**
 * How far the dev clock moves for a scenario, from the real time: for a scenario with `reviewDay`, forward to the same
 * time of day on the next review day (0 when the check-in day already is one, at most 6 days); 0 for every other
 * scenario.
 * The check-in day starts at 04:00, so at 02:00 on a Monday the check-in day is still Sunday.
 */
export const seedClockOffsetMs = (name: SeedScenarioName, realNow: Date): number => {
  const review = seedScenarioOf(name).reviewDay
  if (!review) return 0
  const daysAhead = (weekdayOf(review.day) - dateOf(checkInDayFor(realNow)).getDay() + 7) % 7
  // Same wall-clock time on the target day, so a daylight saving change in between does not move the check-in day.
  const target = new Date(realNow)
  target.setDate(target.getDate() + daysAhead)
  return target.getTime() - realNow.getTime()
}

/** When onboarding finished for a scenario that moves it (noon, `onboardingDaysAgo` days before `today`), else null. */
export const seedOnboardingFinishFor = (name: SeedScenarioName, today: string): string | null => {
  const { reviewDay, trend, earlierWeeks } = seedScenarioOf(name)
  if (earlierWeeks) return dateOf(addDays(earlierReviewDayFor(today, earlierWeeks.length), -6)).toISOString()
  const daysAgo = reviewDay?.onboardingDaysAgo ?? trend?.onboardingDaysAgo
  if (daysAgo === undefined) return null
  return dateOf(addDays(today, -daysAgo)).toISOString()
}

/**
 * The review day of the Home trend scenarios, from today's weekday: the last one before today is 2 to 6 days back,
 * never today (Home would offer the review) and never yesterday (the app rescores yesterday on every load, which would
 * replace the seeded row). Monday: Saturday; Tuesday to Friday: Sunday; Saturday and Sunday: Monday.
 */
export const trendReviewDayFor = (today: string): ReviewDay => {
  const weekday = dateOf(today).getDay()
  if (weekday === 1) return 'sat'
  if (weekday === 0 || weekday === 6) return 'mon'
  return 'sun'
}

/** The review day a scenario stores, or null to leave the user's own. */
export const seedReviewDayFor = (name: SeedScenarioName, today: string): ReviewDay | null => {
  const { reviewDay, trend, earlierWeeks } = seedScenarioOf(name)
  if (reviewDay) return reviewDay.day
  return trend || earlierWeeks ? trendReviewDayFor(today) : null
}

// The last review day before `today` of a Progress scenario, or the one `weeksBefore` weeks before it.
const earlierReviewDayFor = (today: string, weeksBefore: number): string =>
  addDays(lastReviewDayBefore(today, historyFromSetup(trendReviewDayFor(today))), -7 * weeksBefore)

/** The last review day of a Progress scenario, or null for every other one: its row comes from the sources of that day. */
export const seedLastWeekFor = (name: SeedScenarioName, today: string): string | null =>
  seedScenarioOf(name).earlierWeeks ? earlierReviewDayFor(today, 0) : null

export type SeedPastWeek = Omit<SeedWeekDetails, 'weeksBefore' | 'fractions'> & { firstDay: string }

/** The weeks with a focus and answers that a Progress scenario writes, by their first day. None for the others. */
export const seedPastWeeksFor = (name: SeedScenarioName, today: string): SeedPastWeek[] =>
  (seedScenarioOf(name).weekDetails ?? []).map(({ weeksBefore, focus, answers }) => ({ focus, answers, firstDay: addDays(earlierReviewDayFor(today, weeksBefore), -6) }))

/** The rows a Progress scenario writes, oldest first: the made-up scores with the areas of the last week. None for the others. */
export const seedWeekRowsFor = (name: SeedScenarioName, today: string, lastWeek: ScoreResult): { day: string; result: ScoreResult }[] => {
  const { earlierWeeks: scores, weekDetails } = seedScenarioOf(name)
  if (!scores) return []
  if (lastWeek.score === null) throw new Error('No score on the last review day')
  return [...scores, lastWeek.score].flatMap((score, index) => {
    if (score === null) return []
    const weeksBefore = scores.length - index
    const fractions = weekDetails?.find((details) => details.weeksBefore === weeksBefore)?.fractions
    return [{ day: earlierReviewDayFor(today, weeksBefore), result: { ...(fractions ? withFractions(lastWeek, fractions) : lastWeek), score } }]
  })
}

/**
 * The row a Home trend scenario writes for the last review day before `today` (`seedReviewDayFor`: on the review day
 * itself, the one a week back), for `none` the onboarding day's row, or null (not a trend scenario). Today's score is worked out like a past day's (`scoreForDay`), from the stored check-ins
 * and the seeded onboarding answers, so the change Home shows is known. Throws when today has no number or the row's
 * score would leave 0 to 100: the seed then shows its error instead of a wrong state.
 */
export const seedTrendRowFor = (
  name: SeedScenarioName,
  today: string,
  sources: DayScoringSources,
): { day: string; result: ScoreResult } | null => {
  const { trend: scenarioTrend } = seedScenarioOf(name)
  const trend = scenarioTrend?.row
  if (!scenarioTrend || !trend) return null
  const current = scoreForDay(today, sources)
  if (current.score === null) throw new Error('No score today')
  if (trend.kind === 'none') return { day: addDays(today, -scenarioTrend.onboardingDaysAgo), result: current }
  const day = lastReviewDayBefore(today, historyFromSetup(seedReviewDayFor(name, today) ?? trendReviewDayFor(today)))
  if (trend.kind === 'areas') return { day, result: withFractions(current, trend.fractions) }
  if (trend.kind === 'areaAdded') return { day, result: withoutPillar(current, trend.pillar) }
  const score = trend.kind === 'change' ? current.score - trend.change : current.score >= 50 ? current.score - 30 : current.score + 30
  if (score < 0 || score > 100) throw new Error('The row would leave 0 to 100')
  const configVersion = trend.kind === 'oldConfig' ? seedOldConfigVersion : current.configVersion
  return { day, result: { ...current, score, configVersion } }
}

/** The review day a `none` scenario (`trendWaiting`) needs empty: the last one before `today`. Null for every other scenario. */
export const seedWaitingReviewDayFor = (name: SeedScenarioName, today: string): string | null => {
  const { trend } = seedScenarioOf(name)
  if (trend?.row.kind !== 'none') return null
  return lastReviewDayBefore(today, historyFromSetup(seedReviewDayFor(name, today) ?? trendReviewDayFor(today)))
}

/**
 * The waiting line (row 4b) needs the review day without a score row and without a number from the stored check-ins
 * (else the install isn't fresh, and today's score isn't the one this scenario gives). The seed only adds data, so on an install where an earlier seed left either (the 20 Dec Sunday report: after `trendDownAreas`,
 * its row and 37 days of check-ins, Home said "6 lower than last week") this throws and the seed shows its error, never
 * a trend line. `hasRow`: the review day has a live row; `sources`: Home's sources with the check-ins of the review
 * day's 30 days.
 */
export const checkWaitingReviewDay = (day: string, hasRow: boolean, sources: DayScoringSources): void => {
  if (hasRow) throw new Error(`The review day ${day} already has a score row from earlier data: open trendWaiting on a fresh install`)
  if (scoreForDay(day, sources).score !== null) {
    throw new Error(`The review day ${day} has a score from the check-ins already stored: open trendWaiting on a fresh install`)
  }
}

/**
 * Today's score with the named pillars at other fractions, scored again by core-scoring (`combinePillars`, the current
 * config's weights): the score and fractions are those of a real day. Throws when a pillar is not measured today or a
 * fraction is not a 2-decimal value from 0 to 1.
 */
export const withFractions = (current: ScoreResult, fractions: PillarFractionMap): ScoreResult => {
  for (const [id, fraction] of Object.entries(fractions) as [PillarId, number][]) {
    if (!current.pillars.some((pillar) => pillar.id === id && pillar.measured && pillar.fraction !== null)) throw new Error(`${id} is not measured today`)
    if (!(fraction >= 0 && fraction <= 1) || Math.abs(Math.round(fraction * 100) - fraction * 100) > 1e-9) throw new Error(`${id}: ${fraction} is not a fraction`)
  }
  const pillars = current.pillars.map((pillar) => {
    const fraction = fractions[pillar.id]
    if (fraction === undefined) return pillar
    // `components` stay today's: the stored row keeps only the fractions (`toScoreSnapshotInput`), and `combinePillars` reads only fraction and weight.
    return { ...pillar, fraction, earned: Math.round(fraction * pillar.available * 100) / 100, level: levelFor(fraction, currentScoringConfig) }
  })
  const result = combinePillars(pillars, currentScoringConfig)
  if (result.score === null || result.configVersion !== current.configVersion) throw new Error('The row has no score under today\'s config')
  return result
}

/**
 * Today's score without one measured pillar, scored again by core-scoring (`combinePillars`): the review day's row when
 * that area was added since. Throws when the pillar is not measured today or the rest has no number.
 */
export const withoutPillar = (current: ScoreResult, id: PillarId): ScoreResult => {
  if (!current.pillars.some((pillar) => pillar.id === id && pillar.measured && pillar.fraction !== null)) throw new Error(`${id} is not measured today`)
  const pillars = current.pillars.map((pillar) => (pillar.id === id ? { ...pillar, measured: false, fraction: null, earned: 0, level: 'notMeasured' as const } : pillar))
  const result = combinePillars(pillars, currentScoringConfig)
  if (result.score === null) throw new Error(`Without ${id} the row has no score`)
  return result
}

const sameProducts = (a: readonly string[], b: readonly string[]): boolean => [...a].sort().join(',') === [...b].sort().join(',')

/**
 * True when a stored tobacco row says something else than the row the scenario's tobacco answer makes (status, quit
 * date, products, smoking at home, stopped ago; `answeredOn` is left out). The live row is the scoring base (architecture
 * 6.3), so the seed resets such a row: otherwise Home scores a vape row left by an earlier run, never the scenario.
 */
export const isOtherTobaccoRow = (stored: TobaccoRowValues, wanted: TobaccoRowValues): boolean =>
  stored.status !== wanted.status ||
  stored.quitDate !== wanted.quitDate ||
  !sameProducts(stored.products, wanted.products) ||
  stored.smokingAtHome !== wanted.smokingAtHome ||
  stored.stoppedAgo !== wanted.stoppedAgo
