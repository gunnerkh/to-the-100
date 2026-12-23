import { checkInDayFor } from '@tothe100/core-scoring'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { AnswersPatch } from './checkInAnswers'
import type { CheckInStore } from './checkInStore'
import type { HealthConsentState, OnboardingAnswers } from './onboardingAnswers'
import { canCalculateScore } from './onboardingFlow'
import type { HealthEraseGuard } from './weeklyReviewStore'

// Onboarding T9 (onboarding.md screen 8, daily check-in 4.2): the mood and drinks answered on screen 8 are day 1's
// check-in answers, for the check-in day they were given on (the day starts at 04:00). They are written through the
// check-in store once, right after onboarding, and then cleared from the onboarding answers, so they live in one place
// only: the check-in owns them from then on (a Clear or a health delete removes them for good).

export type OnboardingCheckInInput = {
  answers: OnboardingAnswers
  healthConsent: HealthConsentState | null
  // When onboarding finished (ISO time); null falls back to `now`.
  completedAt: string | null
  now: Date
}

export type OnboardingCheckInSeed = { day: string; patch: AnswersPatch }

// Only questions still unanswered that day are filled: an answer given in the check-in always wins.
export const onboardingCheckInPatch = (
  { answers, healthConsent }: Pick<OnboardingCheckInInput, 'answers' | 'healthConsent'>,
  existing: CheckInAnswers | null,
): AnswersPatch => {
  // Same rule as the check-in: without the health-data consent nothing from screen 8 is recorded (T8), and the
  // Alcohol card is for drinkers with consent only (checkInAnswers planCheckIn).
  if (!canCalculateScore(healthConsent)) return {}
  const { mood, drinksToday } = answers.checkIn
  const isDrinker = answers.alcohol === 'yes'
  return {
    ...(mood !== null && (existing?.mood ?? null) === null ? { mood } : {}),
    ...(isDrinker && drinksToday !== null && (existing?.drinks ?? null) === null ? { drinks: drinksToday } : {}),
  }
}

const hasScreen8Answer = ({ checkIn }: OnboardingAnswers): boolean => checkIn.mood !== null || checkIn.drinksToday !== null

// The check-in day screen 8 was answered on: the day onboarding finished (the day starts at 04:00).
export const onboardingCheckInDay = ({ completedAt, now }: Pick<OnboardingCheckInInput, 'completedAt' | 'now'>): string =>
  checkInDayFor(completedAt ? new Date(completedAt) : now)

// What to do with screen 8's copy, given the record already stored for its day (null: none).
// - Day 1, no record yet: write the answers, then clear the copy.
// - Day 1, a record already there: the check-in owns that day (it was written before, maybe then cleared with Clear,
//   or came from another phone), so nothing is written and the copy is cleared. This is what stops a Clear coming
//   undone on a reload when clearing the copy failed after the write.
// - A later day: never back-dated. The copy is cleared only if that day's record already holds its answers (a write
//   whose clear failed), so a stale copy stops scoring through the onboarding fallback (Hirao's review).
export type OnboardingCheckInStep = { write: AnswersPatch | null; clearCopy: boolean }

export const onboardingCheckInStep = (
  input: OnboardingCheckInInput,
  existing: CheckInAnswers | null,
): OnboardingCheckInStep => {
  const nothing = { write: null, clearCopy: false }
  if (!canCalculateScore(input.healthConsent) || !hasScreen8Answer(input.answers)) return nothing
  const isDayOne = onboardingCheckInDay(input) === checkInDayFor(input.now)
  if (existing) {
    const holdsAnswers = Object.keys(onboardingCheckInPatch(input, existing)).length === 0
    return { write: null, clearCopy: isDayOne || holdsAnswers }
  }
  if (!isDayOne) return nothing
  const patch = onboardingCheckInPatch(input, null)
  return { write: Object.keys(patch).length > 0 ? patch : null, clearCopy: true }
}

// Writes screen 8's answers as day 1's check-in. Resolves true when the onboarding copy should be cleared now. `guard`:
// the erase count read with these answers; rejects with `healthErased` when they were erased since (RF-134).
export const writeOnboardingCheckIn = async (store: CheckInStore, input: OnboardingCheckInInput, guard?: HealthEraseGuard): Promise<boolean> => {
  if (!canCalculateScore(input.healthConsent) || !hasScreen8Answer(input.answers)) return false
  const day = onboardingCheckInDay(input)
  const [existing] = await store.loadDays([day])
  const { write, clearCopy } = onboardingCheckInStep(input, existing ?? null)
  if (write) await store.saveAnswers(day, write, guard)
  return clearCopy
}
