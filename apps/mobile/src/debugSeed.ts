import { checkInDayFor } from '@tothe100/core-scoring'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import { addDays, dateOf } from './checkInAnswers'
import { reviewDayOptions } from './consts'
import { emptyBaseline, emptyTobacco, type OnboardingAnswers, type ReviewDay } from './onboardingAnswers'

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
  // Only the review scenarios (`reviewDay`, `monthlyReviewDue`, `monthlyReviewDueHideWeight`): the user's review day;
  // the app's clock moves forward to the next one (devClock.ts), and onboarding is moved back so that it finished
  // `onboardingDaysAgo` days before that day. Every other scenario sets the clock back to the real time and leaves the
  // onboarding day alone.
  reviewDay?: { day: ReviewDay; onboardingDaysAgo: number }
}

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

const monthlyReviewDue = (hideWeight: boolean): SeedScenario => ({
  onboarding: { ...fourAreas, profile: { ...fourAreasProfile, hideWeight } },
  healthConsent: true,
  days: [5, 4, 3, 2, 1].map((daysAgo) => ({ daysAgo, sleep: true, answers: foodAnswers, done: false })),
  reviewDay: { day: 'sun', onboardingDaysAgo: 35 },
})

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
  // than 28 days (weightDueAfterDays) and the 13-week quarterly block is not due yet. No smart scale is read, so the
  // question is asked; WHO-5 stays off in every language until the licence. Five check-in days in the review week
  // (sleep and food), so "Fill in other days" doesn't come first. Run on a fresh install: a weight typed in an earlier
  // review on this phone would make it not due.
  monthlyReviewDue: monthlyReviewDue(false),
  // The same with "Hide my weight" on (Persona C): after entering, only "Saved" shows, never the number.
  monthlyReviewDueHideWeight: monthlyReviewDue(true),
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

const weekdayOf = (day: ReviewDay): number => reviewDayOptions.find((option) => option.value === day)?.weekday ?? 0

/**
 * How far the dev clock moves for a scenario, from the real time: for `reviewDay`, forward to the same time of day
 * on the next review day (0 when the check-in day already is one, at most 6 days); 0 for every other scenario.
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
  const review = seedScenarioOf(name).reviewDay
  if (!review) return null
  return dateOf(addDays(today, -review.onboardingDaysAgo)).toISOString()
}
