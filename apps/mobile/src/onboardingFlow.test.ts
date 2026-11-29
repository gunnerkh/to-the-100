import { emptyAnswers, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import {
  asksDrinksToday,
  canCalculateScore,
  canReadHealth,
  canSkip,
  nextStep,
  onboardingSteps,
  previousStep,
  progressFor,
  setAlcohol,
  setTobaccoStatus,
  showsStepText,
  skipStep,
  stepPaths,
  tobaccoFollowUps,
} from './onboardingFlow'

const answers = (change: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({ ...emptyAnswers, ...change })

describe('step order', () => {
  it('follows the 9 screens of the spec, with screen 8 and 9 in two parts', () => {
    expect(onboardingSteps).toEqual([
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
    ])
    expect(onboardingSteps.map((step) => progressFor(step).step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8, 9, 9])
    expect(progressFor('save').total).toBe(9)
  })

  it('moves forward and back one screen at a time, with no step before welcome or after save', () => {
    expect(nextStep('welcome')).toBe('mainFocus')
    expect(nextStep('checkIn')).toBe('firstScore')
    expect(nextStep('save')).toBeNull()
    expect(previousStep('consent')).toBe('mainFocus')
    expect(previousStep('welcome')).toBeNull()
  })

  it('writes "Step N of 9" only on the first two screens', () => {
    expect(onboardingSteps.filter(showsStepText)).toEqual(['welcome', 'mainFocus'])
  })

  it('has a unique route for every step', () => {
    expect(new Set(Object.values(stepPaths)).size).toBe(onboardingSteps.length)
  })
})

describe('skip rules', () => {
  it('lets every question screen be skipped, but not welcome, consent, the score or sign-in', () => {
    expect(onboardingSteps.filter(canSkip)).toEqual(['mainFocus', 'profile', 'tobacco', 'alcohol', 'baseline', 'checkIn', 'rhythm'])
  })

  it('clears the skipped screen only, so it becomes an Area to add instead of a zero', () => {
    const answered = answers({
      mainFocus: 'sleep',
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      baseline: { vegDays: '3-5', closePeople: '1-2', strengthDays: '0', bloodPressure: 'no' },
    })

    const skipped = skipStep(answered, 'tobacco')

    expect(skipped.tobacco).toEqual(emptyTobacco)
    expect(skipped.mainFocus).toBe('sleep')
    expect(skipped.baseline).toEqual(answered.baseline)
  })

  it('drops the drinks answer when alcohol is skipped', () => {
    const drinker = answers({ alcohol: 'yes', checkIn: { mood: 4, drinksToday: 2 } })

    expect(skipStep(drinker, 'alcohol')).toMatchObject({ alcohol: null, checkIn: { mood: 4, drinksToday: null } })
  })
})

describe('tobacco follow-ups', () => {
  it('asks a non-smoker nothing more', () => {
    expect(tobaccoFollowUps({ ...emptyTobacco, status: 'never' })).toEqual({
      whenStopped: false,
      products: false,
      perDay: false,
      quitOffer: false,
    })
  })

  it('asks a former smoker when they stopped', () => {
    expect(tobaccoFollowUps({ ...emptyTobacco, status: 'usedTo' })).toMatchObject({ whenStopped: true, products: false })
  })

  it('asks a smoker which products and how many, and offers a quit plan', () => {
    expect(tobaccoFollowUps({ ...emptyTobacco, status: 'yes' })).toEqual({
      whenStopped: false,
      products: true,
      perDay: true,
      quitOffer: true,
    })
  })

  it('forgets smoker follow-ups when the answer changes to never, but keeps the home question', () => {
    const smoker = { ...emptyTobacco, status: 'yes' as const, products: ['cigarettes' as const], perDay: 10, wantsQuitPlan: true, smokeAtHome: true }

    expect(setTobaccoStatus(smoker, 'never')).toEqual({ ...emptyTobacco, status: 'never', smokeAtHome: true })
  })

  it('forgets the quit date when a former smoker says they smoke now', () => {
    const former = { ...emptyTobacco, status: 'usedTo' as const, stoppedAgo: '1to5' as const }

    expect(setTobaccoStatus(former, 'yes').stoppedAgo).toBeNull()
  })
})

describe('alcohol', () => {
  it('asks the drinks question in the first check-in only for drinkers', () => {
    expect(asksDrinksToday(answers({ alcohol: 'yes' }))).toBe(true)
    expect(asksDrinksToday(answers({ alcohol: 'noOrRarely' }))).toBe(false)
    expect(asksDrinksToday(answers())).toBe(false)
  })

  it('removes a drinks answer when the user becomes a non-drinker', () => {
    expect(setAlcohol(answers({ alcohol: 'yes', checkIn: { mood: null, drinksToday: 3 } }), 'noOrRarely').checkIn.drinksToday).toBeNull()
  })
})

describe('consent order', () => {
  it('reads Health only after consent and a connection', () => {
    expect(canReadHealth(answers({ healthConsent: 'granted', healthConnection: 'connected' }))).toBe(true)
    expect(canReadHealth(answers({ healthConsent: 'granted', healthConnection: 'requested' }))).toBe(true)
    expect(canReadHealth(answers({ healthConsent: 'granted', healthConnection: 'denied' }))).toBe(false)
    expect(canReadHealth(answers({ healthConsent: 'declined', healthConnection: 'connected' }))).toBe(false)
    expect(canReadHealth(answers({ healthConsent: null, healthConnection: null }))).toBe(false)
  })

  it('calculates a score only with the health-data consent', () => {
    expect(canCalculateScore(answers({ healthConsent: 'granted' }))).toBe(true)
    expect(canCalculateScore(answers({ healthConsent: 'declined' }))).toBe(false)
  })
})

describe('stored answers', () => {
  it('round-trips through JSON', () => {
    const answered = answers({ reasons: ['travel'], mainFocus: 'sleep', alcohol: 'yes' })

    expect(parseAnswers(serializeAnswers(answered))).toEqual(answered)
  })

  it('starts empty for missing, damaged or unknown-version data', () => {
    expect(parseAnswers(null)).toEqual(emptyAnswers)
    expect(parseAnswers('{not json')).toEqual(emptyAnswers)
    expect(parseAnswers('{"version":99}')).toEqual(emptyAnswers)
  })

  it('fills sections added later with their defaults', () => {
    expect(parseAnswers('{"version":1,"mainFocus":"stress"}')).toEqual({ ...emptyAnswers, mainFocus: 'stress' })
  })
})
