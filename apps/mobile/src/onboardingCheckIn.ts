import { checkInDayFor } from '@tothe100/core-scoring'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { AnswersPatch } from './checkInAnswers'
import type { CheckInStore } from './checkInStore'
import type { ConsentDecision, OnboardingAnswers } from './onboardingAnswers'
import { canCalculateScore } from './onboardingFlow'

// Onboarding T9 (onboarding.md screen 8, daily check-in 4.2): the mood and drinks answered on screen 8 are day 1's
// check-in answers, for the check-in day they were given on (the day starts at 04:00). They are written through the
// check-in store once, right after onboarding, and then cleared from the onboarding answers, so they live in one place
// only: the check-in owns them from then on (a Clear or a health delete removes them for good).

export type OnboardingCheckInInput = {
  answers: OnboardingAnswers
  healthConsent: ConsentDecision | null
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

// The day the answers are for, or null when they are not day 1's any more (an install that finished onboarding before
// this was built keeps its old answers as they were: they are never back-dated into an earlier day).
export const onboardingCheckInDay = ({ answers, completedAt, now }: Omit<OnboardingCheckInInput, 'healthConsent'>): string | null => {
  if (!hasScreen8Answer(answers)) return null
  const day = checkInDayFor(completedAt ? new Date(completedAt) : now)
  return day === checkInDayFor(now) ? day : null
}

// Writes screen 8's answers as day 1's check-in. Resolves true when the onboarding copy can be cleared: they were
// written, or that day already held its own answers. False when there is nothing to do (or no consent).
export const writeOnboardingCheckIn = async (store: CheckInStore, input: OnboardingCheckInInput): Promise<boolean> => {
  if (!canCalculateScore(input.healthConsent)) return false
  const day = onboardingCheckInDay(input)
  if (!day) return false
  const [existing] = await store.loadDays([day])
  const patch = onboardingCheckInPatch(input, existing ?? null)
  if (Object.keys(patch).length > 0) await store.saveAnswers(day, patch)
  return true
}
