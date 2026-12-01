import type { SupportedLanguage } from '../types'

// Reviewed exceptions to the string checks in strings.test.ts. Keep this list short.
//
// An entry needs a reason a reviewer can check: who decided, and why the wording is allowed here (for example
// "Dr. Fatima, 3 Dec: 'risk of withdrawal' is the required safety note, compliance 6.4"). A string that fails
// today and still has to be fixed is listed with a reason starting "TODO: fix (Seima/Sulaman)".
// An entry that no longer matches anything fails the test, so remove it when the string is fixed.

export type StringCheck = 'healthWord' | 'azSuffix'

export type AllowListEntry = {
  check: StringCheck
  language: SupportedLanguage
  /** Translation key, for example "onboarding.tobacco.whyWeAskBody". */
  key: string
  /** The banned term (as in healthWords.ts) or the glued text (as found by azSuffixes.ts). */
  match: string
  reason: string
}

export const todoPrefix = 'TODO: fix (Seima/Sulaman)'

export const allowList: readonly AllowListEntry[] = [
  { check: 'healthWord', language: 'en', key: 'scoreInfo.whatItIsnt', match: 'diagnos*', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'en', key: 'scoreInfo.whatItIsnt', match: 'predict*', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'en', key: 'scoreInfo.whatItIsnt', match: 'how long you will live', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'az', key: 'scoreInfo.whatItIsnt', match: 'diaqnoz', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'az', key: 'scoreInfo.whatItIsnt', match: 'proqnoz', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'ja', key: 'scoreInfo.whatItIsnt', match: '診断', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'ja', key: 'scoreInfo.whatItIsnt', match: '予測', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
  { check: 'healthWord', language: 'ja', key: 'scoreInfo.whatItIsnt', match: '寿命', reason: 'Dr. Fatima, 1 Dec 2026 (F2, pillar-detail 14.1 row 3): the method screen must say the score does not diagnose or predict lifespan; the word appears only as a denial' },
]
