import type { SupportedLanguage } from '@tothe100/core-i18n'

// Each in its own language, never translated (language-and-units.md 2, rule 7).
export const languageNames: Record<SupportedLanguage, string> = { en: 'English', az: 'Azərbaycanca', ja: '日本語' }

// Literal test IDs, so the e2e ID check sees each one.
export const languageOptions = [
  { language: 'en', testID: 'language.answer.en' },
  { language: 'az', testID: 'language.answer.az' },
  { language: 'ja', testID: 'language.answer.ja' },
] as const satisfies readonly { language: SupportedLanguage; testID: string }[]
