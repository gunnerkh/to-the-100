import type { QuitAgoAnswer, TobaccoProduct as ScoringTobaccoProduct } from '@tothe100/core-scoring'
import { defaultWeeklyReviewTime } from '@tothe100/platform-notifications'

// The answers collected during onboarding (docs/design/onboarding.md). Kept as one JSON document in the
// encrypted local database until the domain tables (tobacco, weekly answers, check-ins) are built.

export type Reason = 'grandchildren' | 'independent' | 'travel' | 'energy' | 'family' | 'other'

export type MainFocus = 'energy' | 'sleep' | 'stress' | 'fitness' | 'eating' | 'quitSmoking' | 'drinkLess' | 'notSure'

export type ConsentDecision = 'granted' | 'declined'

// Where the health-data consent stands (healthConsent.ts, RF-127). Only 'granted' means on. 'askAgain': a "yes" that no
// longer counts (older text or another market). 'updateApp': the same, and only a newer app has the text to ask with.
export type HealthConsentState = ConsentDecision | 'askAgain' | 'updateApp'

// What happened when the user tried to connect Apple Health or Health Connect on screen 3.
// "requested" is iOS after the system sheet: iOS never says whether read access was allowed.
export type HealthConnection = 'connected' | 'requested' | 'denied' | 'notInstalled' | 'unsupported'

export type Sex = 'female' | 'male' | 'unspecified'

export type TobaccoStatus = 'never' | 'usedTo' | 'yes'

// Answer bands come from core-scoring, so they always match the quit-year bands of the scoring config.
export type StoppedAgo = QuitAgoAnswer

export type TobaccoProduct = ScoringTobaccoProduct

export type AlcoholAnswer = 'noOrRarely' | 'yes'

export type AlcoholDays = 'lessThan1' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | 'notSure'

export type AlcoholUsual = 'upTo1' | '2' | '3' | '4to5' | '6plus' | 'notSure'

export type AlcoholMost = 'none' | AlcoholUsual

export type VegDays = '0-2' | '3-5' | '6-7' | 'notSure'

export type ClosePeople = '0' | '1-2' | '3-5' | '6+' | 'notSure'

export type StrengthDays = '0' | '1' | '2+' | 'notSure'

export type BloodPressureKnown = 'yes' | 'roughly' | 'no' | 'notSure'

export type MoodFace = 1 | 2 | 3 | 4 | 5

export type ReviewDay = 'sat' | 'sun' | 'mon'

export type ProfileAnswers = {
  birthYear: number | null
  sex: Sex | null
  heightCm: number | null
  weightKg: number | null
  wheelchair: boolean | null
  hideWeight: boolean
}

export type TobaccoAnswers = {
  status: TobaccoStatus | null
  stoppedAgo: StoppedAgo | null
  products: TobaccoProduct[]
  perDay: number | null
  wantsQuitPlan: boolean | null
  smokeAtHome: boolean | null
}

// Our three alcohol questions (alcohol-questions.md), null when not answered. They count only while the alcohol answer is
// "Yes": read them with `drinkingOf` (drinking.ts), never from here.
export type DrinkingAnswers = {
  // Days with alcohol in a usual week.
  days: AlcoholDays | null
  // How much on such a day.
  usual: AlcoholUsual | null
  // The most in one day in the last 4 weeks.
  most: AlcoholMost | null
}

export type DrinkingQuestion = keyof DrinkingAnswers

export type DrinkingAnswer = AlcoholDays | AlcoholMost

export type BaselineAnswers = {
  vegDays: VegDays | null
  closePeople: ClosePeople | null
  strengthDays: StrengthDays | null
  bloodPressure: BloodPressureKnown | null
}

export type CheckInAnswers = {
  mood: MoodFace | null
  drinksToday: number | null
}

export type RhythmAnswers = {
  // Local time, "HH:MM".
  checkInTime: string
  reviewDay: ReviewDay
  appLock: boolean
}

// Me → Notifications (NT7). On this phone only, next to the check-in time and review day in `rhythm`. Off keeps the time.
export type ReminderChoices = {
  checkInReminderOn: boolean
  weeklyReviewReminderOn: boolean
  // Local time, "HH:MM", 08:00 to 21:29.
  weeklyReviewTime: string
  // "Show details in notifications" (decision 65). Stored only: nothing reads it, and no reminder changes with it (NT4).
  notificationDetails: boolean
}

export type OnboardingAnswers = {
  version: 1
  reasons: Reason[]
  reasonOther: string
  mainFocus: MainFocus | null
  // The health-data consent is not kept here: the append-only consents table is the only record of it.
  healthConnection: HealthConnection | null
  profile: ProfileAnswers
  // Profile comes again after a later "Yes" in setup, with answers from the page without an agreement (RF-248): Skip there
  // keeps them, also after a restart.
  isProfileAskedAgain: boolean
  tobacco: TobaccoAnswers
  alcohol: AlcoholAnswer | null
  drinking: DrinkingAnswers
  baseline: BaselineAnswers
  checkIn: CheckInAnswers
  // The focus library idea screen 8 offered with "Make it my focus" (RF-33); null for "Choose later", or when no area is
  // measured yet. The weekly review store opens only
  // after onboarding, so it saves the focus row then (useWeeklyReview).
  focusAction: string | null
  rhythm: RhythmAnswers
  reminders: ReminderChoices
}

export const emptyTobacco: TobaccoAnswers = {
  status: null,
  stoppedAgo: null,
  products: [],
  perDay: null,
  wantsQuitPlan: null,
  smokeAtHome: null,
}

export const emptyDrinking: DrinkingAnswers = { days: null, usual: null, most: null }

export const emptyBaseline: BaselineAnswers = { vegDays: null, closePeople: null, strengthDays: null, bloodPressure: null }

export const emptyProfile: ProfileAnswers = {
  birthYear: null,
  sex: null,
  heightCm: null,
  weightKg: null,
  wheelchair: null,
  hideWeight: false,
}

export const emptyCheckIn: CheckInAnswers = { mood: null, drinksToday: null }

// Design README 6: the weekly review defaults to Sunday (the local weekend).
export const defaultRhythm: RhythmAnswers = { checkInTime: '20:00', reviewDay: 'sun', appLock: false }

export const defaultReminders: ReminderChoices = {
  checkInReminderOn: true,
  weeklyReviewReminderOn: true,
  weeklyReviewTime: defaultWeeklyReviewTime,
  notificationDetails: false,
}

export const emptyAnswers: OnboardingAnswers = {
  version: 1,
  reasons: [],
  reasonOther: '',
  mainFocus: null,
  healthConnection: null,
  profile: emptyProfile,
  isProfileAskedAgain: false,
  tobacco: emptyTobacco,
  alcohol: null,
  drinking: emptyDrinking,
  baseline: emptyBaseline,
  checkIn: emptyCheckIn,
  focusAction: null,
  rhythm: defaultRhythm,
  reminders: defaultReminders,
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const section = <T extends object>(fallback: T, value: unknown): T =>
  isRecord(value) ? { ...fallback, ...(value as Partial<T>) } : fallback

// Reads stored answers. Unknown or damaged JSON starts again from empty answers instead of crashing.
export const parseAnswers = (json: string | null | undefined): OnboardingAnswers => {
  if (!json) return emptyAnswers
  try {
    const stored: unknown = JSON.parse(json)
    if (!isRecord(stored) || stored.version !== emptyAnswers.version) return emptyAnswers
    // Documents saved before the consents table became the source of truth carried a copy of the decision, and older ones the
    // area of the focus idea (RF-274). Left out here, they go with the next save.
    const { healthConsent: _staleConsentCopy, focusPillar: _staleFocusArea, ...rest } = stored
    return {
      ...emptyAnswers,
      ...(rest as Partial<OnboardingAnswers>),
      profile: section(emptyProfile, stored.profile),
      tobacco: section(emptyTobacco, stored.tobacco),
      drinking: section(emptyDrinking, stored.drinking),
      baseline: section(emptyBaseline, stored.baseline),
      checkIn: section(emptyCheckIn, stored.checkIn),
      rhythm: section(defaultRhythm, stored.rhythm),
      reminders: section(defaultReminders, stored.reminders),
    }
  } catch {
    return emptyAnswers
  }
}

export const serializeAnswers = (answers: OnboardingAnswers): string => JSON.stringify(answers)
