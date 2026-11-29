import { createI18n } from '@tothe100/core-i18n'
import { tabAccessibilityLabel } from './tabAccessibility'

const labelIn = (language: string, platform: string) => {
  const { t } = createI18n({ language })
  return tabAccessibilityLabel(t, { label: t('tabs.family'), position: 3, count: 4, platform })
}

describe('tabAccessibilityLabel', () => {
  it.each([
    ['en', 'Family, tab, 3 of 4'],
    ['az', 'Yaxınlar, bölmə 3, cəmi 4'],
    ['ja', '家族、タブ、4個中3個目'],
  ])('gives a fully translated iOS label in %s', (language, expected) => {
    expect(labelIn(language, 'ios')).toBe(expected)
  })

  it.each(['az', 'ja'])('mixes no English words into %s', (language) => {
    expect(labelIn(language, 'ios')).not.toMatch(/\b(tab|of)\b/)
  })

  it('says "tab" once, because the iOS button role does not add it', () => {
    expect(labelIn('en', 'ios')?.match(/tab/g)).toHaveLength(1)
  })

  it('keeps the default on Android, where TalkBack announces the tab role itself', () => {
    expect(labelIn('en', 'android')).toBeUndefined()
  })
})
