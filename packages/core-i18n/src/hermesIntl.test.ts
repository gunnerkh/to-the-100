import { describe, expect, it, vi } from 'vitest'
import { createI18n, flattenKeys, pseudoLanguage, supportedLanguages, translations } from '../index'
import { messageArguments } from './checks/messageParts'
import type { TranslationTree } from './types'

// Bug A2: on Android every plural showed its raw ICU source, because Hermes has no Intl.PluralRules and no
// Intl.Locale. Node has full ICU, so the other tests never saw it. This file takes both away before anything is
// imported (vi.hoisted runs first), so core-i18n loads the way it does in the app.
vi.hoisted(() => {
  Reflect.deleteProperty(Intl, 'PluralRules')
  Reflect.deleteProperty(Intl, 'Locale')
})

const rawIcuPattern = /, (plural|selectordinal|select),/

const lookup = (tree: TranslationTree, key: string): string => {
  const value = key
    .split('.')
    .reduce<TranslationTree | string | undefined>((node, part) => (typeof node === 'object' ? node[part] : undefined), tree)
  return typeof value === 'string' ? value : ''
}

// A plausible value for every argument of an English message: 2 for plurals and numbers, text for the rest.
const sampleValues = (key: string): Record<string, string | number> =>
  Object.fromEntries(
    messageArguments(lookup(translations.en, key), 'en').map((entry) => {
      const [name = '', kind] = entry.split(':')
      return [name, kind === 'plural' || kind === 'number' ? 2 : 'x']
    }),
  )

describe('on an engine without Intl.PluralRules (Hermes)', () => {
  it('installs Intl.Locale on import, before any message is formatted', () => {
    expect(typeof Intl.Locale).toBe('function')
    expect(new Intl.Locale('az').language).toBe('az')
  })

  it('formats the Home plurals in English', () => {
    const i18n = createI18n({ language: 'en' })
    expect(i18n.t('home.score.building', { missing: 4 })).toBe('Building your score · add 4 more areas')
    expect(i18n.t('home.score.building', { missing: 1 })).toBe('Building your score · add 1 more area')
    expect(i18n.t('home.questions', { count: 3 })).toBe('3 questions')
    expect(i18n.t('home.questions', { count: 1 })).toBe('1 question')
    expect(typeof Intl.PluralRules).toBe('function')
  })

  it.each(['az', 'ja'])('formats the Home plurals in %s', (language) => {
    const i18n = createI18n({ language })
    for (const text of [i18n.t('home.score.building', { missing: 4 }), i18n.t('home.questions', { count: 3 })]) {
      expect(text).not.toMatch(rawIcuPattern)
      expect(text).not.toContain('#')
      expect(text).toMatch(/[34]/)
    }
  })

  it('formats Azerbaijani ordinals with the right suffix', () => {
    const resources = { az: { day: '{n, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün' } }
    const i18n = createI18n({ language: 'az', resources })
    expect([1, 3, 6, 9, 40].map((n) => i18n.t('day', { n }))).toEqual([
      '1-ci gün',
      '3-cü gün',
      '6-cı gün',
      '9-cu gün',
      '40-cı gün',
    ])
  })

  it('formats English ordinals', () => {
    const resources = { en: { place: '{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}' } }
    const i18n = createI18n({ language: 'en', resources })
    expect([1, 2, 3, 4, 11, 22].map((n) => i18n.t('place', { n }))).toEqual(['1st', '2nd', '3rd', '4th', '11th', '22nd'])
  })

  it.each([...supportedLanguages, pseudoLanguage])('%s never renders a raw plural, ordinal or select', (language) => {
    const i18n = createI18n({ language, includePseudoLocale: language === pseudoLanguage })
    for (const key of flattenKeys(translations.en)) {
      expect(i18n.t(key, sampleValues(key)), `${language}:${key}`).not.toMatch(rawIcuPattern)
    }
  })
})
