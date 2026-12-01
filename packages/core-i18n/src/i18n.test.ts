import { IntlMessageFormat } from 'intl-messageformat'
import { describe, expect, it } from 'vitest'
import { localeInfo, pseudoLanguage, supportedLanguages } from './consts'
import { createI18n, resolveLanguage, translations } from './createI18n'
import { flattenKeys } from './flattenKeys'
import { pseudoLocalizeMessage } from './pseudoLocalize'

const valueAt = (tree: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree)

const englishKeys = flattenKeys(translations.en).sort()

describe('translation resources', () => {
  it('has at least the app name and the four tab titles', () => {
    expect(englishKeys).toEqual(
      expect.arrayContaining(['app.name', 'tabs.family', 'tabs.home', 'tabs.me', 'tabs.progress']),
    )
  })

  it.each(supportedLanguages)('%s has exactly the English keys', (language) => {
    expect(flattenKeys(translations[language]).sort()).toEqual(englishKeys)
  })

  it.each(supportedLanguages)('%s has no empty values', (language) => {
    for (const key of englishKeys) {
      const value = valueAt(translations[language], key)
      expect(typeof value === 'string' && value.trim().length > 0, `${language}:${key}`).toBe(true)
    }
  })

  it.each(supportedLanguages)('%s parses as a valid ICU message', (language) => {
    const i18n = createI18n({ language })
    for (const key of englishKeys) {
      const value = valueAt(translations[language], key) as string
      expect(() => new IntlMessageFormat(value, language), `${language}:${key}`).not.toThrow()
      if (!value.includes('{')) {
        expect(i18n.t(key), `${language}:${key}`).toBe(value)
      }
    }
  })

  it.each(supportedLanguages)('%s uses the same placeholders as English', (language) => {
    // An ICU argument is a name followed by "}" or "," ({done}, {target, plural, …}); text inside a plural branch
    // such as "{Gün: …" is not one. A placeholder used in several branches counts once.
    const placeholders = (message: string) =>
      [...new Set([...message.matchAll(/\{(\w+)\s*[},]/g)].map((match) => match[1]))].sort()
    for (const key of englishKeys) {
      expect(placeholders(valueAt(translations[language], key) as string), `${language}:${key}`).toEqual(
        placeholders(valueAt(translations.en, key) as string),
      )
    }
  })

  it('marks Azerbaijani and Japanese as needing native review', () => {
    expect(localeInfo.az.reviewStatus).toBe('needsNativeReview')
    expect(localeInfo.ja.reviewStatus).toBe('needsNativeReview')
  })
})

describe('createI18n', () => {
  it('returns translated tab titles', () => {
    expect(createI18n({ language: 'az' }).t('tabs.home')).toBe('Ana səhifə')
    expect(createI18n({ language: 'ja' }).t('tabs.progress')).toBe('あゆみ')
  })

  it('falls back to English for an unknown language', () => {
    expect(createI18n({ language: 'fr' }).t('tabs.me')).toBe('Me')
  })

  it('formats ICU plurals per language', () => {
    const resources = {
      en: { days: '{count, plural, one {# day} other {# days}}' },
      ja: { days: '{count, plural, other {#日}}' },
    }
    const english = createI18n({ language: 'en', resources })
    expect(english.t('days', { count: 1 })).toBe('1 day')
    expect(english.t('days', { count: 3 })).toBe('3 days')
    expect(createI18n({ language: 'ja', resources }).t('days', { count: 3 })).toBe('3日')
  })
})

describe('resolveLanguage', () => {
  it('picks the first supported device language', () => {
    expect(resolveLanguage(['de-DE', 'az-Latn-AZ', 'en-GB'])).toBe('az')
    expect(resolveLanguage(['ja_JP'])).toBe('ja')
  })

  it('defaults to English', () => {
    expect(resolveLanguage([])).toBe('en')
    expect(resolveLanguage(['ru-RU'])).toBe('en')
  })
})

describe('pseudo-locale', () => {
  it('is at least 40% longer than English for every key', () => {
    for (const key of englishKeys) {
      const source = valueAt(translations.en, key) as string
      expect(pseudoLocalizeMessage(source).length).toBeGreaterThanOrEqual(Math.ceil(source.length * 1.4))
    }
  })

  it('accents text and brackets it', () => {
    expect(pseudoLocalizeMessage('Home')).toMatch(/^\[Ĥöɱé~+\]$/)
  })

  it('keeps placeholders and plural syntax working', () => {
    const message = pseudoLocalizeMessage('Hi {name}, {count, plural, one {# day} other {# days}} left')
    expect(message).toContain('{name}')
    const i18n = createI18n({ language: 'en', resources: { en: { greeting: message } } })
    expect(i18n.t('greeting', { name: 'Ada', count: 2 })).toMatch(/^\[Ĥí Ada, 2 ďáýš ļéƒţ~+\]$/)
  })

  it('is available as en-XA when requested', () => {
    const i18n = createI18n({ language: pseudoLanguage, includePseudoLocale: true })
    expect(i18n.t('tabs.progress')).toMatch(/^\[Þŕöğŕéšš~+\]$/)
  })
})
