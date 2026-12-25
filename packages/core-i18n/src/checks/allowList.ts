import { appNames } from '../consts/appName'
import type { SupportedLanguage } from '../types'

// Reviewed exceptions to the string checks in strings.test.ts. Keep this list short.
//
// An entry needs a reason a reviewer can check: who decided, and why the wording is allowed here (for example
// "Dr. Fatima, 3 Dec: 'risk of withdrawal' is the required safety note, compliance 6.4"). A string that fails
// today and still has to be fixed is listed with a reason starting "TODO: fix (Seima/Sulaman)".
// An entry that no longer matches anything fails the test, so remove it when the string is fixed.

export type StringCheck = 'healthWord' | 'azSuffix' | 'sameAsEnglish'

export type AllowListEntry = {
  check: StringCheck
  language: SupportedLanguage
  /** Translation key, for example "onboarding.tobacco.whyWeAskBody". */
  key: string
  /** The banned term (as in healthWords.ts), the glued text (as found by azSuffixes.ts) or, for 'sameAsEnglish', the whole value. */
  match: string
  reason: string
}

export const todoPrefix = 'TODO: fix (Seima/Sulaman)'

// The quit plan's "day {day}" in Azerbaijani (glossary G53, Seima, 30 Nov 2026): the ending follows the number inside
// an ICU `selectordinal`, one branch per CLDR ordinal category (1-ci, 3-cü, 6-cı, 9-cu), so vowel harmony is always
// right. That is the safe form the placeholder rule asks for; the check only sees "#" with letters after it.
const azOrdinalDayKeys = [
  'home.areas.quitPlanDay',
  'home.areas.quitPlanDayA11yLabel',
  'pillar.smokeFree.quitDay',
  'quitPlan.dayHero',
] as const
const azOrdinalEndings = ['#-ci', '#-cü', '#-cı', '#-cu'] as const
const azOrdinalDays: AllowListEntry[] = azOrdinalDayKeys.flatMap((key) =>
  azOrdinalEndings.map((match) => ({
    check: 'azSuffix' as const,
    language: 'az' as const,
    key,
    match,
    reason: 'Seima, 2 Dec 2026 (glossary G53, quit-plan 12): the ending is chosen per CLDR ordinal branch of a selectordinal, so it always matches the number',
  })),
)

// RF-61 (Seima S-11): words that read the same in English and in that language, so an AZ or JA value made only of
// these (plus placeholders, numbers and punctuation) may equal the English. Per language (Seima's review of #359, Hirao
// approved): Azerbaijani writes kq, sm and "Oldu" (glossary G75), Japanese writes ヘルスケア and ヘルスコネクト. Every
// term must still be used by such a value in its language (strings.test.ts), so the lists cannot grow stale. A word
// that is the same only in one string goes on the allow list below instead.
const sharedEverywhere = ['App Store', 'Google Play', 'AI', 'HbA1c', 'ml'] as const

// The app's name, where the language writes it as English does.
const sharedName = (language: 'az' | 'ja'): string[] => ([appNames.en] as string[]).filter((name) => name === appNames[language])

export const sameAsEnglishWords: Record<'az' | 'ja', readonly string[]> = {
  az: [...sharedName('az'), ...sharedEverywhere, 'Apple Health', 'Health Connect'],
  ja: [...sharedName('ja'), ...sharedEverywhere, 'OK', 'kg', 'cm'],
}

export const allowList: readonly AllowListEntry[] = [
  ...azOrdinalDays,
  { check: 'sameAsEnglish', language: 'az', key: 'snap.drinkKind.sake', match: 'Sake', reason: 'Malik, 17 Dec 2026 (RF-61): the drink name is the same loanword in Azerbaijani; Seima to confirm in the next native review batch' },
  { check: 'healthWord', language: 'en', key: 'scoreInfo.whatItIsnt', match: 'diagnos*', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'en', key: 'scoreInfo.whatItIsnt', match: 'predict*', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'en', key: 'scoreInfo.whatItIsnt', match: 'how long you will live', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'az', key: 'scoreInfo.whatItIsnt', match: 'diaqnoz', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'az', key: 'scoreInfo.whatItIsnt', match: 'proqnoz', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'ja', key: 'scoreInfo.whatItIsnt', match: '診断', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'ja', key: 'scoreInfo.whatItIsnt', match: '予測', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'ja', key: 'scoreInfo.whatItIsnt', match: '寿命', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
]
