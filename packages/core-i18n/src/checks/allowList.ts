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

export const allowList: readonly AllowListEntry[] = []
