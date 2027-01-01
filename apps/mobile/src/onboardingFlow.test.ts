import { emptyAnswers, emptyBaseline, emptyDrinking, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import {
  activeSteps,
  asksDrinksToday,
  canCalculateScore,
  canReadHealth,
  canSkip,
  nextStep,
  onboardingSteps,
  previousStep,
  progressFor,
  resumeStep,
  setAlcohol,
  setDrinking,
  setTobaccoStatus,
  showsStepText,
  skipProfile,
  skipStep,
  stepAfterLateConsent,
  stepPaths,
  tobaccoFollowUps,
  toggleChange,
  withoutHealthAnswers,
  withProfileAskedAgain,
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
      'alcoholDays',
      'alcoholUsual',
      'alcoholMost',
      'baseline',
      'checkIn',
      'firstScore',
      'rhythm',
      'save',
    ])
    expect(onboardingSteps.map((step) => progressFor(step, 'granted').step)).toEqual([1, 2, 3, 4, 5, 6, 6, 6, 6, 7, 8, 8, 9, 9])
    expect(progressFor('save', 'granted').total).toBe(9)
    expect(progressFor('welcome', null).total).toBe(9)
  })

  it('moves forward and back one screen at a time, with no step before welcome or after save', () => {
    expect(nextStep('welcome', null, null)).toBe('mainFocus')
    expect(nextStep('profile', 'granted', null)).toBe('tobacco')
    expect(nextStep('checkIn', 'granted', null)).toBe('firstScore')
    expect(nextStep('save', 'granted', null)).toBeNull()
    expect(previousStep('consent', null, null)).toBe('mainFocus')
    expect(previousStep('checkIn', 'granted', null)).toBe('baseline')
    expect(previousStep('welcome', null, null)).toBeNull()
  })
})

describe('without the health-data consent (Kataoka, 29 Nov)', () => {
  it('leaves out tobacco, alcohol, baseline and the check-in (T8: screen 8 skips Part 1)', () => {
    expect(activeSteps('declined', null)).toEqual(['welcome', 'mainFocus', 'consent', 'profile', 'firstScore', 'rhythm', 'save'])
    expect(nextStep('profile', 'declined', null)).toBe('firstScore')
    expect(previousStep('firstScore', 'declined', null)).toBe('profile')
  })

  it('a late "yes" asks screens 5-7 and then the check-in again', () => {
    expect(activeSteps('granted', null)).toContain('checkIn')
    expect(nextStep('baseline', 'granted', null)).toBe('checkIn')
    expect(nextStep('checkIn', 'granted', null)).toBe('firstScore')
  })

  it('counts 6 steps, so the bar still ends full', () => {
    expect(activeSteps('declined', null).map((step) => progressFor(step, 'declined').step)).toEqual([1, 2, 3, 4, 5, 6, 6])
    expect(progressFor('save', 'declined')).toEqual({ step: 6, total: 6 })
  })

  it('resumes after a screen that is no longer asked', () => {
    expect(resumeStep('alcohol', 'declined', null)).toBe('firstScore')
    expect(resumeStep('checkIn', 'declined', null)).toBe('firstScore')
    expect(resumeStep('alcohol', 'granted', null)).toBe('alcohol')
    expect(resumeStep('profile', 'declined', null)).toBe('profile')
  })

  it('RF-130: without an answer that counts, a restart after screen 3 goes back to it', () => {
    for (const consent of [null, 'askAgain'] as const) {
      for (const step of ['profile', 'alcohol', 'firstScore', 'save'] as const) expect(resumeStep(step, consent, null)).toBe('consent')
      expect(resumeStep('mainFocus', consent, null)).toBe('mainFocus')
      expect(resumeStep('consent', consent, null)).toBe('consent')
    }
    // Asking would not help until the app is updated.
    expect(resumeStep('profile', 'updateApp', null)).toBe('profile')
    expect(resumeStep('alcohol', 'updateApp', null)).toBe('firstScore')
  })

  it('drops answers from screens 5-7 and the check-in', () => {
    const answered = answers({
      tobacco: { ...emptyTobacco, status: 'yes', products: ['vape'] },
      alcohol: 'yes',
      baseline: { vegDays: '3-5', closePeople: '1-2', strengthDays: '1', bloodPressure: 'yes' },
      checkIn: { mood: 4, drinksToday: 2 },
      mainFocus: 'sleep',
    })

    expect(withoutHealthAnswers(answered)).toEqual({ ...answered, tobacco: emptyTobacco, alcohol: null, baseline: emptyBaseline, checkIn: { mood: null, drinksToday: null } })
  })

  it('a later "yes" in setup opens Profile again, and Skip there keeps what was answered (RF-248)', () => {
    expect([stepAfterLateConsent('granted'), stepAfterLateConsent('declined'), stepAfterLateConsent(null)]).toEqual(['profile', 'firstScore', 'firstScore'])
    expect(withProfileAskedAgain(emptyAnswers)).toBe(emptyAnswers)
    const opened = { ...emptyAnswers.profile, birthYear: 1965, hideWeight: true }
    const again = withProfileAskedAgain(answers({ profile: opened }))
    const changed = { ...again, profile: { ...opened, birthYear: 1970, sex: 'male' as const, weightKg: 70, wheelchair: true } }
    expect(skipProfile(changed, true, opened).profile).toEqual(opened)
    expect(skipProfile({ ...changed, isProfileAskedAgain: false }, true, opened).profile).toEqual(emptyAnswers.profile)
    // Without an agreement the fields that aren't on the page are left alone.
    expect(skipProfile(changed, false, opened).profile).toEqual({ ...emptyAnswers.profile, weightKg: 70, wheelchair: true, hideWeight: true })
  })

  it('"Hide my weight numbers" alone counts as an answer there: Skip never turns it off (RF-248)', () => {
    const opened = { ...emptyAnswers.profile, hideWeight: true }
    const again = withProfileAskedAgain(answers({ profile: opened }))
    expect(again.isProfileAskedAgain).toBe(true)
    expect(skipProfile(again, true, opened).profile).toEqual(opened)
  })

  it('writes "Step N of 9" only on the first two screens', () => {
    expect(onboardingSteps.filter(showsStepText)).toEqual(['welcome', 'mainFocus'])
  })

  it('has a unique route for every step', () => {
    expect(new Set(Object.values(stepPaths)).size).toBe(onboardingSteps.length)
  })
})

describe('our three alcohol questions (alcohol-questions.md 2)', () => {
  const drinking = { days: '3', usual: '2', most: '4to5' } as const

  it('are asked one after another after "Yes", and never without it', () => {
    expect(nextStep('alcohol', 'granted', 'yes')).toBe('alcoholDays')
    expect(nextStep('alcoholDays', 'granted', 'yes')).toBe('alcoholUsual')
    expect(nextStep('alcoholUsual', 'granted', 'yes')).toBe('alcoholMost')
    expect(nextStep('alcoholMost', 'granted', 'yes')).toBe('baseline')
    expect(previousStep('baseline', 'granted', 'yes')).toBe('alcoholMost')
    for (const alcohol of ['noOrRarely', null] as const) {
      expect(nextStep('alcohol', 'granted', alcohol)).toBe('baseline')
      expect(previousStep('baseline', 'granted', alcohol)).toBe('alcohol')
    }
    expect(nextStep('profile', 'declined', 'yes')).toBe('firstScore')
  })

  it('setup reopens on the page it was closed on, or after it when "Yes" is gone', () => {
    expect(resumeStep('alcoholUsual', 'granted', 'yes')).toBe('alcoholUsual')
    expect(resumeStep('alcoholUsual', 'granted', null)).toBe('baseline')
    expect(resumeStep('alcoholMost', 'declined', 'yes')).toBe('firstScore')
    expect(resumeStep('alcoholMost', 'askAgain', 'yes')).toBe('consent')
  })

  it('Skip clears this answer only', () => {
    expect(skipStep(answers({ alcohol: 'yes', drinking }), 'alcoholUsual').drinking).toEqual({ ...drinking, usual: null })
  })

  it('"No or rarely", Skip and no health agreement take the three answers away', () => {
    const drinker = answers({ alcohol: 'yes', drinking })
    expect(setAlcohol(drinker, 'yes').drinking).toEqual(drinking)
    expect(setAlcohol(drinker, 'noOrRarely').drinking).toEqual(emptyDrinking)
    expect(skipStep(drinker, 'alcohol').drinking).toEqual(emptyDrinking)
    expect(withoutHealthAnswers(drinker).drinking).toEqual(emptyDrinking)
  })

  it('an answer without "Yes" is not kept', () => {
    expect(setDrinking(answers({ alcohol: 'yes' }), 'days', '7').drinking).toEqual({ ...emptyDrinking, days: '7' })
    expect(setDrinking(answers({ alcohol: 'noOrRarely' }), 'days', '7').drinking).toEqual(emptyDrinking)
  })
})

describe('skip rules', () => {
  it('lets every question screen be skipped, but not welcome, consent, the score or sign-in', () => {
    expect(onboardingSteps.filter(canSkip)).toEqual(['mainFocus', 'profile', 'tobacco', 'alcohol', 'alcoholDays', 'alcoholUsual', 'alcoholMost', 'baseline', 'checkIn', 'rhythm'])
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
    expect(canReadHealth('granted', answers({ healthConnection: 'connected' }))).toBe(true)
    expect(canReadHealth('granted', answers({ healthConnection: 'requested' }))).toBe(true)
    expect(canReadHealth('granted', answers({ healthConnection: 'denied' }))).toBe(false)
    expect(canReadHealth('declined', answers({ healthConnection: 'connected' }))).toBe(false)
    expect(canReadHealth(null, answers({ healthConnection: 'connected' }))).toBe(false)
  })

  it('calculates a score only with the health-data consent', () => {
    expect(canCalculateScore('granted')).toBe(true)
    expect(canCalculateScore('declined')).toBe(false)
    expect(canCalculateScore(null)).toBe(false)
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

  it('ignores a consent copy left in older documents: the consents table decides', () => {
    expect(parseAnswers('{"version":1,"healthConsent":"granted"}')).toEqual(emptyAnswers)
  })

  it('fills sections added later with their defaults', () => {
    expect(parseAnswers('{"version":1,"mainFocus":"stress"}')).toEqual({ ...emptyAnswers, mainFocus: 'stress' })
  })
})

describe('toggleChange', () => {
  it('adds or removes the item, as the tap did, and gives the same result when it runs again', () => {
    const add = toggleChange('b')
    expect([add(['a']), add(['a']), add(['a', 'b']), add([])]).toEqual([['a', 'b'], ['a', 'b'], ['a', 'b'], ['b']])
    const remove = toggleChange('a')
    expect([remove(['a', 'b']), remove(['a', 'b'])]).toEqual([['b'], ['b']])
  })

  it('RF-160: an item the tap removed is not added back to a list a delete emptied', () => {
    const remove = toggleChange('a')
    remove(['a'])
    expect(remove([])).toEqual([])
  })
})
