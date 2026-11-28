import { createI18n, pseudoLanguage, resolveLanguage } from '@tothe100/core-i18n'
import { getLocales } from 'expo-localization'

// Start a dev build with EXPO_PUBLIC_PSEUDO_LOCALE=1 to see every string accented and 40% longer.
const usePseudoLocale = __DEV__ && process.env.EXPO_PUBLIC_PSEUDO_LOCALE === '1'

const deviceLanguage = resolveLanguage(getLocales().map((locale) => locale.languageTag))

export const i18n = createI18n({
  language: usePseudoLocale ? pseudoLanguage : deviceLanguage,
  includePseudoLocale: usePseudoLocale,
})
