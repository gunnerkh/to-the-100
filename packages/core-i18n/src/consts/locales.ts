import type { LocaleInfo, SupportedLanguage } from '../types'

export const defaultLanguage: SupportedLanguage = 'en'

export const supportedLanguages: readonly SupportedLanguage[] = ['en', 'az', 'ja']

// Development-only locale: English, accented and 40% longer, to catch truncation and hard-coded strings.
export const pseudoLanguage = 'en-XA'

export const pseudoLengthIncrease = 0.4

export const localeInfo: Record<SupportedLanguage, LocaleInfo> = {
  en: { nativeName: 'English', reviewStatus: 'source' },
  az: { nativeName: 'Azərbaycanca', reviewStatus: 'needsNativeReview' },
  ja: { nativeName: '日本語', reviewStatus: 'needsNativeReview' },
}
