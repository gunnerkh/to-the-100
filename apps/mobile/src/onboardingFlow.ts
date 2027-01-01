import { alcoholSteps, type AlcoholStepId } from './drinking'
import {
  defaultRhythm,
  emptyBaseline,
  emptyCheckIn,
  emptyDrinking,
  emptyProfile,
  emptyTobacco,
  type AlcoholAnswer,
  type DrinkingAnswer,
  type DrinkingQuestion,
  type HealthConsentState,
  type OnboardingAnswers,
  type ProfileAnswers,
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
  // Our three questions, only after "Yes" (alcohol-questions.md 2).
  'alcoholDays',
  'alcoholUsual',
  'alcoholMost',
  'baseline',
  'checkIn',
  'firstScore',
  'rhythm',
  'save',
] as const

export type OnboardingStep = (typeof onboardingSteps)[number]

// Screens 5-7 ask about tobacco, alcohol and daily habits, which are health data. Without the health-data
// consent they are not asked during onboarding; they come back later, after consent (Kataoka, 29 Nov).
const healthQuestionSteps: readonly OnboardingStep[] = ['tobacco', 'alcohol', 'alcoholDays', 'alcoholUsual', 'alcoholMost', 'baseline']

// Without the consent screen 8 skips its Part 1 too (T8, Dr. Fatima on #253): the mood question is health data, and
// under T9 it would be day 1's check-in. A late "yes" on screen 3 brings it back after screens 5-7.
const stepsLeftOutWithoutConsent: readonly OnboardingStep[] = [...healthQuestionSteps, 'checkIn']

const isAlcoholStep = (step: OnboardingStep): step is AlcoholStepId => alcoholSteps.some(({ id }) => id === step)

// The steps this user goes through. Before the first answer every step is still ahead. A "yes" that no longer counts asks
// nothing about health either. The three alcohol questions are asked only after "Yes".
export const activeSteps = (healthConsent: HealthConsentState | null, alcohol: AlcoholAnswer | null): readonly OnboardingStep[] =>
  onboardingSteps.filter(
    (step) => (healthConsent === null || healthConsent === 'granted' || !stepsLeftOutWithoutConsent.includes(step)) && (alcohol === 'yes' || !isAlcoholStep(step)),
  )

// The progress bar counts each pair as one step: check-in with its score reveal, rhythm with save.
const progressGroup: Record<OnboardingStep, string> = {
  welcome: 'welcome',
  mainFocus: 'mainFocus',
  consent: 'consent',
  profile: 'profile',
  tobacco: 'tobacco',
  alcohol: 'alcohol',
  alcoholDays: 'alcohol',
  alcoholUsual: 'alcohol',
  alcoholMost: 'alcohol',
  baseline: 'baseline',
  checkIn: 'checkIn',
  firstScore: 'checkIn',
  rhythm: 'rhythm',
  save: 'rhythm',
}

export type Progress = { step: number; total: number }

// 9 steps in the full flow, 6 once the health-data consent is declined.
export const progressFor = (step: OnboardingStep, healthConsent: HealthConsentState | null): Progress => {
  // The three alcohol questions share screen 6's place, so the alcohol answer changes nothing here.
  const groups = [...new Set(activeSteps(healthConsent, null).map((active) => progressGroup[active]))]
  return { step: groups.indexOf(progressGroup[step]) + 1, total: groups.length }
}

// "Step N of 9" is written out only on the first two screens, so the flow does not feel long.
export const showsStepText = (step: OnboardingStep): boolean => step === 'welcome' || step === 'mainFocus'

// Route paths under src/app/onboarding.
export const stepPaths = {
  welcome: '/onboarding/welcome',
  mainFocus: '/onboarding/focus',
  consent: '/onboarding/consent',
  profile: '/onboarding/profile',
  tobacco: '/onboarding/tobacco',
  alcohol: '/onboarding/alcohol',
  alcoholDays: '/onboarding/alcohol-days',
  alcoholUsual: '/onboarding/alcohol-usual',
  alcoholMost: '/onboarding/alcohol-most',
  baseline: '/onboarding/baseline',
  checkIn: '/onboarding/check-in',
  firstScore: '/onboarding/score',
  rhythm: '/onboarding/rhythm',
  save: '/onboarding/save',
} as const satisfies Record<OnboardingStep, string>

// Screen 8 without consent (team decision T8): "Turn on health information" opens screen 3 again with this param. A "yes"
// then goes on to Profile, which asked less without it (RF-248), screens 5-7 and back to screen 8 with a score; a "no" goes
// straight back to screen 8.
export const lateConsentParam = { returnTo: 'firstScore' } as const

export const stepAfterLateConsent = (decision: HealthConsentState | null): OnboardingStep =>
  decision === 'granted' ? 'profile' : 'firstScore'

// "I already have an account" opens sign-in. It sits outside the numbered flow (Kataoka, 29 Nov).
export const signInPath = '/onboarding/sign-in'

export const isOnboardingStep = (value: string): value is OnboardingStep =>
  (onboardingSteps as readonly string[]).includes(value)

export const nextStep = (step: OnboardingStep, healthConsent: HealthConsentState | null, alcohol: AlcoholAnswer | null): OnboardingStep | null => {
  const steps = onboardingSteps.slice(onboardingSteps.indexOf(step) + 1)
  return steps.find((candidate) => activeSteps(healthConsent, alcohol).includes(candidate)) ?? null
}

export const previousStep = (step: OnboardingStep, healthConsent: HealthConsentState | null, alcohol: AlcoholAnswer | null): OnboardingStep | null => {
  const steps = onboardingSteps.slice(0, onboardingSteps.indexOf(step)).reverse()
  return steps.find((candidate) => activeSteps(healthConsent, alcohol).includes(candidate)) ?? null
}

const isAfterConsent = (step: OnboardingStep): boolean => onboardingSteps.indexOf(step) > onboardingSteps.indexOf('consent')

/**
 * Where a restart resumes: the saved step, or the next asked step if the saved one is no longer asked. After screen 3 with
 * no answer that counts, screen 3 again: "Update the app" lets the person go on without answering, and the updated app
 * must ask before any health question (RF-130, family.md 12.3).
 */
export const resumeStep = (step: OnboardingStep, healthConsent: HealthConsentState | null, alcohol: AlcoholAnswer | null): OnboardingStep => {
  if (isAfterConsent(step) && (healthConsent === null || healthConsent === 'askAgain')) return 'consent'
  return activeSteps(healthConsent, alcohol).includes(step) ? step : (nextStep(step, healthConsent, alcohol) ?? step)
}

// Asked only with the health-data consent: their answers are saved with `updateHealthAnswer`.
export const isHealthStep = (step: OnboardingStep): boolean => stepsLeftOutWithoutConsent.includes(step)

/**
 * The step to open instead of a health page without a consent that counts, however the page was opened (RF-248): where
 * setup would reopen. Null: the page itself. Profile is asked after a "no" too, but never before the answer.
 */
export const stepInsteadOf = (step: OnboardingStep, healthConsent: HealthConsentState | null, alcohol: AlcoholAnswer | null): OnboardingStep | null => {
  if (healthConsent === 'granted' || !(isHealthStep(step) || step === 'profile')) return null
  const target = resumeStep(step, healthConsent, alcohol)
  return target === step ? null : target
}

// Screens with a visible Skip. Welcome needs none (Continue works with nothing chosen), consent offers
// "Not now" instead, and the score reveal and sign-in are not questions.
const skippableSteps: readonly OnboardingStep[] = ['mainFocus', 'profile', 'tobacco', 'alcohol', 'alcoholDays', 'alcoholUsual', 'alcoholMost', 'baseline', 'checkIn', 'rhythm']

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
    case 'alcoholDays':
    case 'alcoholUsual':
    case 'alcoholMost':
      return alcoholSteps.filter(({ id }) => id === step).reduce((current, { question }) => setDrinking(current, question, null), answers)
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

// Without a product the app would guess between smoking and vaping (Dr. Fatima's step 1 rulings, 5).
export const isTobaccoAnswered = (tobacco: TobaccoAnswers): boolean => {
  const { whenStopped, products } = tobaccoFollowUps(tobacco)
  return tobacco.status !== null && !(whenStopped && tobacco.stoppedAgo === null) && !(products && tobacco.products.length === 0)
}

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

// "No or rarely" and no answer also take the three answers away (compliance/alcohol-questions-2026-12-27.md 5). Another
// phone can send "No or rarely" while they are still saved here, so a new "Yes" starts without them too.
export const setAlcohol = (answers: OnboardingAnswers, alcohol: AlcoholAnswer | null): OnboardingAnswers => ({
  ...answers,
  alcohol,
  drinking: alcohol === 'yes' && answers.alcohol === 'yes' ? answers.drinking : emptyDrinking,
  checkIn: alcohol === 'yes' ? answers.checkIn : { ...answers.checkIn, drinksToday: null },
})

// One of the three alcohol questions; null clears it. Without "Yes" there is nothing to keep.
export const setDrinking = (answers: OnboardingAnswers, question: DrinkingQuestion, answer: DrinkingAnswer | null): OnboardingAnswers =>
  answers.alcohol === 'yes' ? { ...answers, drinking: { ...answers.drinking, [question]: answer } } : answers

// Without the health-data consent nothing from screens 5-7 is kept (compliance 3.3, Kataoka 29 Nov), and no
// check-in answer either (T8: Part 1 of screen 8 is not asked).
export const withoutHealthAnswers = (answers: OnboardingAnswers): OnboardingAnswers => ({
  ...setAlcohol(answers, null),
  tobacco: emptyTobacco,
  baseline: emptyBaseline,
  checkIn: emptyCheckIn,
})

/**
 * After a "no" in setup: also without the weight and wheelchair use given in this setup (RF-248). `accountWheelchair` is
 * what the account has, and stays. The other answers of Profile stay, "Hide my weight numbers" too.
 */
export const withoutSetupHealthAnswers = (answers: OnboardingAnswers, accountWheelchair: boolean | null): OnboardingAnswers => ({
  ...withoutHealthAnswers(answers),
  profile: { ...answers.profile, weightKg: null, wheelchair: accountWheelchair },
  isProfileAskedAgain: false,
})

// After a "yes" that follows Profile without an agreement: Skip on Profile then keeps what was answered there.
export const withProfileAskedAgain = (answers: OnboardingAnswers): OnboardingAnswers => {
  const { birthYear, sex, heightCm, hideWeight } = answers.profile
  const hasAnswer = birthYear !== null || sex !== null || heightCm !== null || hideWeight
  return hasAnswer ? { ...answers, isProfileAskedAgain: true } : answers
}

/**
 * Skip on Profile. Without an agreement only the three fields on the page are cleared. When the page came again after a
 * later "Yes", they and "Hide my weight numbers" are as they were when it opened (`opened`).
 */
export const skipProfile = (answers: OnboardingAnswers, isHealthOn: boolean, opened: ProfileAnswers): OnboardingAnswers => {
  if (!isHealthOn) return { ...answers, profile: { ...answers.profile, birthYear: null, sex: null, heightCm: null } }
  if (answers.isProfileAskedAgain) return { ...answers, profile: { ...opened, weightKg: null, wheelchair: null } }
  return skipStep(answers, 'profile')
}

// Health data is read only after the health-data consent and a connection attempt (compliance 3.3).
// The consent decision comes from the consents table, never from the answers document.
export const canReadHealth = (healthConsent: HealthConsentState | null, answers: OnboardingAnswers): boolean =>
  healthConsent === 'granted' && (answers.healthConnection === 'connected' || answers.healthConnection === 'requested')

// Without the health-data consent nothing is scored (compliance 3.3: "Yes for scoring").
export const canCalculateScore = (healthConsent: HealthConsentState | null): boolean => healthConsent === 'granted'

/**
 * A tap on a list item, for `update`. The first run decides whether the tap chose or removed the item. When the change is
 * made again on answers read after a health erase (RF-160), a removed item is not added back.
 */
export const toggleChange = <T>(item: T): ((items: readonly T[]) => T[]) => {
  let isChosen: boolean | undefined
  return (items) => {
    isChosen ??= !items.includes(item)
    return items.includes(item) === isChosen ? [...items] : toggleItem(items, item)
  }
}

export const toggleItem = <T>(items: readonly T[], item: T): T[] =>
  items.includes(item) ? items.filter((existing) => existing !== item) : [...items, item]
