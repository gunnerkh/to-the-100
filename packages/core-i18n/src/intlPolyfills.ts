// Hermes, the JavaScript engine React Native runs, has Intl.NumberFormat but no Intl.PluralRules and no Intl.Locale.
// intl-messageformat needs PluralRules for every `plural` and `selectordinal`, and i18next-icu swallows the error and
// shows the raw ICU source ("add {missing, plural, ...}"). Node has full ICU, so unit tests never saw it (bug A2).
// Order matters: canonical locales, then Locale, then PluralRules. The first two install themselves only when missing.
import '@formatjs/intl-getcanonicallocales/polyfill.js'
import '@formatjs/intl-locale/polyfill.js'
import { PluralRules } from '@formatjs/intl-pluralrules'
// Each file hands its rules to an installed polyfill, or queues them on a global until one is installed.
import '@formatjs/intl-pluralrules/locale-data/az.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/ja.js'
import { shouldPolyfill } from '@formatjs/intl-pluralrules/should-polyfill.js'
import { supportedLanguages } from './consts/locales'

type PluralRulesLocaleData = Parameters<typeof PluralRules.__addLocaleData>[0]

type LocaleDataQueue = { __FORMATJS_PLURALRULES_DATA__?: PluralRulesLocaleData[] }

const localeDataQueue = globalThis as LocaleDataQueue

const addQueuedLocaleData = (): void => {
  const queued = localeDataQueue.__FORMATJS_PLURALRULES_DATA__
  if (!queued) return
  PluralRules.__addLocaleData(...queued)
  delete localeDataQueue.__FORMATJS_PLURALRULES_DATA__
}

// True when PluralRules is missing, outdated, or lacks one of our languages (Azerbaijani is the usual gap).
export const needsPluralRulesPolyfill = (): boolean =>
  typeof Intl.PluralRules === 'undefined' ||
  supportedLanguages.some((language) => shouldPolyfill(language) !== undefined)

// Safe to call more than once. createI18n calls it before it formats anything.
export const installIntlPolyfills = (): void => {
  addQueuedLocaleData()
  if (Object.is(Intl.PluralRules, PluralRules) || !needsPluralRulesPolyfill()) return
  Object.defineProperty(Intl, 'PluralRules', { value: PluralRules, writable: true, configurable: true })
}
