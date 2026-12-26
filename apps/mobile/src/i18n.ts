import { createI18n, pseudoLanguage, resolveLanguage } from '@tothe100/core-i18n'
import { expoSecureKeyStore, readSecureItemNow } from '@tothe100/platform-storage'
import { getLocales } from 'expo-localization'
import { createLanguageSetting } from './languageChoice'

// Start a dev build with EXPO_PUBLIC_PSEUDO_LOCALE=1 to see every string accented and 40% longer.
const usePseudoLocale = __DEV__ && process.env.EXPO_PUBLIC_PSEUDO_LOCALE === '1'

/**
 * The language the person chose, or the phone's (onboarding.md T7; architecture 5.4.2 section 8b). Read here, when the
 * module loads: before the first frame, the database and the sign-in.
 */
export const appLanguage = createLanguageSetting({
  store: expoSecureKeyStore,
  readNow: readSecureItemNow,
  phoneLanguage: () => resolveLanguage(getLocales().map((locale) => locale.languageTag)),
  onLanguage: (language) => {
    if (!usePseudoLocale) void i18n.changeLanguage(language)
  },
})

export const i18n = createI18n({
  language: usePseudoLocale ? pseudoLanguage : appLanguage.language(),
  includePseudoLocale: usePseudoLocale,
})
