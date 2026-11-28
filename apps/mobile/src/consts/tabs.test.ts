import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { tabs } from './tabs'

describe('tabs', () => {
  it('are Home, Progress, Family and Me in that order', () => {
    expect(tabs.map((tab) => tab.name)).toEqual(['index', 'progress', 'family', 'me'])
  })

  it.each(supportedLanguages)('have a translated title in %s', (language) => {
    const i18n = createI18n({ language })
    for (const tab of tabs) {
      const title = i18n.t(tab.titleKey)
      expect(title).not.toBe(tab.titleKey)
      expect(title.length).toBeGreaterThan(0)
    }
  })
})
