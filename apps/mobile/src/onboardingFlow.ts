import {
  defaultRhythm,
  emptyBaseline,
  emptyCheckIn,
  emptyProfile,
  emptyTobacco,
  type AlcoholAnswer,
  type OnboardingAnswers,
  type TobaccoAnswers,
  type TobaccoStatus,
} from './onboardingAnswers'

// The screens in order (docs/design/onboarding.md). Screen 8 has two parts (check-in, then the score
// reveal) and screen 9 is split into rhythm and save (wireframes recommendation 7); the progress bar
// counts each pair as one step, so the user feels 9 steps.
export const onboardingSteps = [
  'welcome',
  'mainFocus',
  'consent',
  'profile',
  'tobacco',
  'alcohol',
  'baseline',
  'checkIn',
  'firstScore',
  'rhythm',
  'save',
] as const

export type OnboardingStep = (typeof onboardingSteps)[number]

export const progressTotal = 9

const progressNumbers: Record<OnboardingStep, number> = {
  welcome: 1,
  mainFocus: 2,
  consent: 3,
  profile: 4,
  tobacco: 5,
  alcohol: 6,
  baseline: 7,
  checkIn: 8,
  firstScore: 8,
  rhythm: 9,
  save: 9,
}

// Route paths under src/app/onboarding.
export const stepPaths = {
  welcome: '/onboarding/welcome',
  mainFocus: '/onboarding/focus',
  consent: '/onboarding/consent',
  profile: '/onboarding/profile',
  tobacco: '/onboarding/tobacco',
  alcohol: '/onboarding/alcohol',
  baseline: '/onboarding/baseline',
  checkIn: '/onboarding/check-in',
  firstScore: '/onboarding/score',
  rhythm: '/onboarding/rhythm',
  save: '/onboarding/save',
} as const satisfies Record<OnboardingStep, string>

export const isOnboardingStep = (value: string): value is OnboardingStep =>
  (onboardingSteps as readonly string[]).includes(value)

export const progressFor = (step: OnboardingStep) => ({ step: progressNumbers[step], total: progressTotal })

// "Step N of 9" is written out only on the first two screens, so the flow does not feel long.
export const showsStepText = (step: OnboardingStep): boolean => progressNumbers[step] <= 2

export const nextStep = (step: OnboardingStep): OnboardingStep | null =>
  onboardingSteps[onboardingSteps.indexOf(step) + 1] ?? null

export const previousStep = (step: OnboardingStep): OnboardingStep | null =>
  onboardingSteps[onboardingSteps.indexOf(step) - 1] ?? null

// Screens with a visible Skip. Welcome needs none (Continue works with nothing chosen), consent offers
// "Not now" instead, and the score reveal and sign-in are not questions.
const skippableSteps: readonly OnboardingStep[] = ['mainFocus', 'profile', 'tobacco', 'alcohol', 'baseline', 'checkIn', 'rhythm']

export const canSkip = (step: OnboardingStep): boolean => skippableSteps.includes(step)

// Skip leaves the screen unanswered: anything chosen on it is cleared, so it becomes an Area to add, never a zero.
export const skipStep = (answers: OnboardingAnswers, step: OnboardingStep): OnboardingAnswers => {
  switch (step) {
    case 'mainFocus':
      return { ...answers, mainFocus: null }
    case 'profile':
      return { ...answers, profile: emptyProfile }
    case 'tobacco':
      return { ...answers, tobacco: emptyTobacco }
    case 'alcohol':
      return setAlcohol(answers, null)
    case 'baseline':
      return { ...answers, baseline: emptyBaseline }
    case 'checkIn':
      return { ...answers, checkIn: emptyCheckIn }
    case 'rhythm':
      return { ...answers, rhythm: defaultRhythm }
    default:
      return answers
  }
}

export type TobaccoFollowUps = {
  whenStopped: boolean
  products: boolean
  perDay: boolean
  quitOffer: boolean
}

// Follow-ups on screen 5: "I used to" asks when; "Yes" asks which products, how many and offers a quit plan.
// "Does anyone smoke inside your home?" is asked of everyone, so it is not listed here.
export const tobaccoFollowUps = (tobacco: TobaccoAnswers): TobaccoFollowUps => ({
  whenStopped: tobacco.status === 'usedTo',
  products: tobacco.status === 'yes',
  perDay: tobacco.status === 'yes',
  quitOffer: tobacco.status === 'yes',
})

// Changing the main answer drops follow-ups that no longer apply, so they are never stored by mistake.
export const setTobaccoStatus = (tobacco: TobaccoAnswers, status: TobaccoStatus): TobaccoAnswers => {
  const followUps = tobaccoFollowUps({ ...tobacco, status })
  return {
    ...tobacco,
    status,
    stoppedAgo: followUps.whenStopped ? tobacco.stoppedAgo : null,
    products: followUps.products ? tobacco.products : [],
    perDay: followUps.perDay ? tobacco.perDay : null,
    wantsQuitPlan: followUps.quitOffer ? tobacco.wantsQuitPlan : null,
  }
}

// Only drinkers see the drinks question in the first check-in. Non-drinkers are never asked why (compliance 6.4).
export const asksDrinksToday = (answers: OnboardingAnswers): boolean => answers.alcohol === 'yes'

export const setAlcohol = (answers: OnboardingAnswers, alcohol: AlcoholAnswer | null): OnboardingAnswers => ({
  ...answers,
  alcohol,
  checkIn: alcohol === 'yes' ? answers.checkIn : { ...answers.checkIn, drinksToday: null },
})

// Health data is read only after the health-data consent and a connection attempt (compliance 3.3).
export const canReadHealth = (answers: OnboardingAnswers): boolean =>
  answers.healthConsent === 'granted' &&
  (answers.healthConnection === 'connected' || answers.healthConnection === 'requested')

// Without the health-data consent nothing is scored (compliance 3.3: "Yes for scoring").
export const canCalculateScore = (answers: OnboardingAnswers): boolean => answers.healthConsent === 'granted'

export const toggleItem = <T>(items: readonly T[], item: T): T[] =>
  items.includes(item) ? items.filter((existing) => existing !== item) : [...items, item]
