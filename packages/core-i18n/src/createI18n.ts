import i18next from 'i18next'
import type { i18n as I18nInstance, Resource } from 'i18next'
import ICU from 'i18next-icu'
import { az } from './consts/az'
import { en } from './consts/en'
import { ja } from './consts/ja'
import { defaultLanguage, pseudoLanguage, supportedLanguages } from './consts/locales'
import { installIntlPolyfills } from './intlPolyfills'
import { pseudoLocalizeTree } from './pseudoLocalize'
import type { SupportedLanguage, TranslationTree } from './types'

export const translationNamespace = 'translation'

export const translations: Record<SupportedLanguage, TranslationTree> = { en, az, ja }

export type CreateI18nOptions = {
  language: string
  // Dev builds only: adds the en-XA pseudo-locale.
  includePseudoLocale?: boolean
  // Tests only: replaces the bundled resources.
  resources?: Partial<Record<string, TranslationTree>>
}

const buildResources = (options: CreateI18nOptions): Resource => {
  const source = options.resources ?? translations
  const withPseudo = options.includePseudoLocale ? { ...source, [pseudoLanguage]: pseudoLocalizeTree(en) } : source
  return Object.fromEntries(
    Object.entries(withPseudo).map(([language, tree]) => [language, { [translationNamespace]: tree ?? {} }]),
  )
}

export const isSupportedLanguage = (code: string): code is SupportedLanguage =>
  (supportedLanguages as readonly string[]).includes(code)

// Picks the first supported language from the device's preferred list ("az-AZ", "ja-JP", "en-GB").
export const resolveLanguage = (preferredLocales: readonly string[]): SupportedLanguage => {
  for (const locale of preferredLocales) {
    const base = locale.toLowerCase().split(/[-_]/)[0] ?? ''
    if (isSupportedLanguage(base)) return base
  }
  return defaultLanguage
}

// Creates an isolated, synchronously initialised i18next instance with ICU message format.
// Installs the Intl plural polyfills first, so plurals and ordinals format on Hermes too.
export const createI18n = (options: CreateI18nOptions): I18nInstance => {
  installIntlPolyfills()
  const instance = i18next.createInstance()
  instance.use(ICU)
  void instance.init({
    lng: options.language,
    fallbackLng: defaultLanguage,
    supportedLngs: false,
    defaultNS: translationNamespace,
    ns: [translationNamespace],
    resources: buildResources(options),
    initAsync: false,
    interpolation: { escapeValue: false },
    returnNull: false,
  })
  return instance
}
