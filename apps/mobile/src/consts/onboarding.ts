import type { TranslationKey } from '@tothe100/core-i18n'
import type { PillarId } from '@tothe100/core-scoring'
import { consentMarkets, type ConsentMarketCode } from '@tothe100/platform-sync'
import type {
  BloodPressureKnown,
  MainFocus,
  MoodFace,
  Reason,
  StoppedAgo,
  TobaccoProduct,
} from '../onboardingAnswers'

// `id` is the test ID segment (docs/qa/e2e.md 4): a camelCase meaning, never built from translated text.
export type LabelledOption<Value> = { value: Value; labelKey: TranslationKey; id: string }

export const reasonOptions: readonly LabelledOption<Reason>[] = [
  { value: 'grandchildren', labelKey: 'onboarding.why.grandchildren', id: 'grandchildren' },
  { value: 'independent', labelKey: 'onboarding.why.independent', id: 'independent' },
  { value: 'travel', labelKey: 'onboarding.why.travel', id: 'travel' },
  { value: 'energy', labelKey: 'onboarding.why.energy', id: 'energy' },
  { value: 'family', labelKey: 'onboarding.why.family', id: 'family' },
  { value: 'other', labelKey: 'onboarding.why.other', id: 'other' },
]

export const mainFocusOptions: readonly LabelledOption<MainFocus>[] = [
  { value: 'energy', labelKey: 'onboarding.mainFocus.energy', id: 'energy' },
  { value: 'sleep', labelKey: 'onboarding.mainFocus.sleep', id: 'sleep' },
  { value: 'stress', labelKey: 'onboarding.mainFocus.stress', id: 'stress' },
  { value: 'fitness', labelKey: 'onboarding.mainFocus.fitness', id: 'fitness' },
  { value: 'eating', labelKey: 'onboarding.mainFocus.eating', id: 'eatingWell' },
  { value: 'quitSmoking', labelKey: 'onboarding.mainFocus.quitSmoking', id: 'quitSmoking' },
  { value: 'drinkLess', labelKey: 'onboarding.mainFocus.drinkLess', id: 'drinkLess' },
  { value: 'notSure', labelKey: 'onboarding.mainFocus.notSure', id: 'notSure' },
]

export const stoppedAgoOptions: readonly LabelledOption<StoppedAgo>[] = [
  { value: 'under1', labelKey: 'onboarding.tobacco.stoppedUnder1', id: 'under1y' },
  { value: '1to5', labelKey: 'onboarding.tobacco.stopped1to5', id: '1to5y' },
  { value: '5to15', labelKey: 'onboarding.tobacco.stopped5to15', id: '5to15y' },
  { value: 'over15', labelKey: 'onboarding.tobacco.stoppedOver15', id: 'over15y' },
]

export const tobaccoProductOptions: readonly LabelledOption<TobaccoProduct>[] = [
  { value: 'cigarettes', labelKey: 'onboarding.tobacco.cigarettes', id: 'cigarettes' },
  { value: 'vape', labelKey: 'onboarding.tobacco.vape', id: 'vape' },
  { value: 'hookah', labelKey: 'onboarding.tobacco.hookah', id: 'hookah' },
  { value: 'heated', labelKey: 'onboarding.tobacco.heated', id: 'heatedTobacco' },
  { value: 'cigarsPipe', labelKey: 'onboarding.tobacco.cigarsPipe', id: 'cigarsOrPipe' },
]

export const bloodPressureOptions: readonly LabelledOption<BloodPressureKnown>[] = [
  { value: 'yes', labelKey: 'common.yes', id: 'yes' },
  { value: 'roughly', labelKey: 'onboarding.baseline.roughly', id: 'roughly' },
  { value: 'no', labelKey: 'common.no', id: 'no' },
  { value: 'notSure', labelKey: 'common.notSure', id: 'notSure' },
]

// Answer ranges on screen 7, as numbers so each language formats them ({from}-{to}, {count}+).
export type RangeOption<Value> = { value: Value; id: string; from: number; to?: number; orMore?: boolean }

export const vegDayOptions: readonly RangeOption<'0-2' | '3-5' | '6-7'>[] = [
  { value: '0-2', id: '0to2', from: 0, to: 2 },
  { value: '3-5', id: '3to5', from: 3, to: 5 },
  { value: '6-7', id: '6to7', from: 6, to: 7 },
]

export const closePeopleOptions: readonly RangeOption<'0' | '1-2' | '3-5' | '6+'>[] = [
  { value: '0', id: '0', from: 0 },
  { value: '1-2', id: '1to2', from: 1, to: 2 },
  { value: '3-5', id: '3to5', from: 3, to: 5 },
  { value: '6+', id: '6plus', from: 6, orMore: true },
]

export const strengthDayOptions: readonly RangeOption<'0' | '1' | '2+'>[] = [
  { value: '0', id: '0', from: 0 },
  { value: '1', id: '1', from: 1 },
  { value: '2+', id: '2plus', from: 2, orMore: true },
]

// Mood faces 1-5 with the glossary labels (G28-G32). Faces are never level words.
export const moodFaceOptions: readonly LabelledOption<MoodFace>[] = [
  { value: 1, labelKey: 'term.mood.veryLow', id: '1' },
  { value: 2, labelKey: 'term.mood.low', id: '2' },
  { value: 3, labelKey: 'term.mood.okay', id: '3' },
  { value: 4, labelKey: 'term.mood.happy', id: '4' },
  { value: 5, labelKey: 'term.mood.veryHappy', id: '5' },
]

// Drinks today: None · 1 · 2 · 3 or more (opens a stepper from 3).
export const drinksStepperStart = 3
export const drinksStepperMax = 30

export const pillarLabelKeys: Record<PillarId, TranslationKey> = {
  activity: 'term.pillar.activity',
  food: 'term.pillar.food',
  smokeFree: 'term.pillar.smokeFree',
  fitness: 'term.pillar.fitness',
  healthNumbers: 'term.pillar.healthNumbers',
  sleep: 'term.pillar.sleep',
  familyFriends: 'term.pillar.familyFriends',
  alcohol: 'term.pillar.alcohol',
  body: 'term.pillar.body',
  mood: 'term.pillar.mood',
  purpose: 'term.pillar.purpose',
}

export const levelLabelKeys = {
  gettingStarted: 'term.level.gettingStarted',
  good: 'term.level.good',
  great: 'term.level.great',
} as const satisfies Record<string, TranslationKey>

// Stepper ranges for screen 4. The first tap on an empty stepper jumps to the start value (wireframe O4).
// TODO(Halimat): start values should be age and sex averages; these are placeholders. Units are metric only.
export const profileSteppers = {
  birthYear: { min: 1920, maxAgeOffset: 18, start: 1965, step: 1 },
  heightCm: { min: 120, max: 220, start: 165, step: 1 },
  weightKg: { min: 30, max: 250, start: 70, step: 1 },
} as const

export const tobaccoPerDayStepper = { min: 1, max: 80, start: 10, step: 1 } as const

// Screen 9a check-in times, local "HH:MM". "Choose a time" opens a stepper in 30-minute steps.
export const morningCheckInTime = '08:00'
export const eveningCheckInTime = '20:00'
export const checkInTimeStepMinutes = 30

// Weekly review day choices (Sat · Sun · Mon). 0 = Sunday, as in Date.getDay().
export const reviewDayOptions = [
  { value: 'sat', weekday: 6 },
  { value: 'sun', weekday: 0 },
  { value: 'mon', weekday: 1 },
] as const

// Health-data consent (compliance 3.3). Its text and versions are below (`healthConsentText`).
export const healthConsentPurpose = 'healthProcessing'
// Product-improvement consent (compliance 3.6), off by default and not asked yet. Product events, such as
// sync_change_parked, are queued only while its latest decision is a grant.
export const productEventsConsentPurpose = 'productImprovement'
// AI-logging consent (compliance 3.3, consent matrix: photo and voice logging; snap-confirm 15). Nothing is sent to
// `quota` or `ai-extract` unless its latest decision is a grant at the current text's major version. Asked by the AI
// consent screen (components/AiConsentSheet); the row syncs to the server's `consents` as `ai_logging`, which
// `ai-extract` checks again. Text version and placeholders: consts/aiConsent.ts.
export const aiLoggingConsentPurpose = 'aiLogging'

// The version of the health-data text per market, stored with every decision as `{major}.{minor}-{market}` (architecture
// 13.4, C1). 0.1 is the test text: a hosted server doesn't count it (floor 1). Raise the market's version whenever its
// text changes; a new major asks everyone in that market again. Rows from before RF-127 have dated versions, major 0.
export type HealthConsentText = Readonly<Record<ConsentMarket, { major: number; minor: number }>>

export const healthConsentText: HealthConsentText = {
  eu: { major: 0, minor: 1 },
  uk: { major: 0, minor: 1 },
  us: { major: 0, minor: 1 },
  jp: { major: 0, minor: 1 },
  az: { major: 0, minor: 1 },
  ww: { major: 0, minor: 1 },
}

export const healthConsentVersionFor = (market: ConsentMarket, text: HealthConsentText = healthConsentText): string =>
  `${text[market].major}.${text[market].minor}-${market}`

// EU and EEA countries get the GDPR Art. 9 wording, and so does Switzerland (Dr. Fatima, compliance 3.3, answer 6).
const euTextRegions = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT',
  'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'CH',
]

// The areas with their own health-data text. `ww` is every other country. The same list as the server's.
export { consentMarkets }
export type ConsentMarket = ConsentMarketCode

// Only the default for someone who has not answered yet. Once a market is saved, use the saved one: see
// `consentMarketToShow` (healthConsent.ts).
export const consentMarketFor = (regionCode: string | null): ConsentMarket => {
  const region = regionCode?.toUpperCase() ?? ''
  if (region === 'JP') return 'jp'
  if (region === 'AZ') return 'az'
  if (region === 'GB') return 'uk'
  if (region === 'US') return 'us'
  return euTextRegions.includes(region) ? 'eu' : 'ww'
}

export const consentCheckboxKeys: Record<ConsentMarket, TranslationKey> = {
  ww: 'onboarding.consent.checkbox.default',
  uk: 'onboarding.consent.checkbox.default',
  us: 'onboarding.consent.checkbox.default',
  eu: 'onboarding.consent.checkbox.eu',
  jp: 'onboarding.consent.checkbox.jp',
  az: 'onboarding.consent.checkbox.az',
}

// Me → Your country (RF-130), in this order. Not a list of countries: these are all the agreements there are.
export const countryOptions = [
  { market: 'eu', labelKey: 'me.privacy.country.eu', testID: 'me.country.option.eu' },
  { market: 'uk', labelKey: 'me.privacy.country.uk', testID: 'me.country.option.uk' },
  { market: 'us', labelKey: 'me.privacy.country.us', testID: 'me.country.option.us' },
  { market: 'jp', labelKey: 'me.privacy.country.jp', testID: 'me.country.option.jp' },
  { market: 'az', labelKey: 'me.privacy.country.az', testID: 'me.country.option.az' },
  { market: 'ww', labelKey: 'me.privacy.country.ww', testID: 'me.country.option.ww' },
] as const satisfies readonly { market: ConsentMarket; labelKey: TranslationKey; testID: string }[]

// RF-09, T-RS8 (onboarding 9b): the storage line under the sign-in buttons, by market and not by app language. Azerbaijan
// names no place until counsel answers (Dr. Fatima's ruling 2.2, founder decision 30).
export const storageNoteKeys: Record<ConsentMarket, TranslationKey> = {
  ww: 'onboarding.save.storageNote',
  uk: 'onboarding.save.storageNote',
  us: 'onboarding.save.storageNote',
  eu: 'onboarding.save.storageNote',
  jp: 'onboarding.save.storageNote',
  az: 'onboarding.save.storageNoteAz',
}

// Scoring spec 8: the baseline is the first 7 days.
export const baselineDays = 7
