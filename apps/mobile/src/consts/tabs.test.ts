import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { tabs } from './tabs'

describe('tabs', () => {
  it('are Home, Progress and Me in that order (Family waits for its screen)', () => {
    expect(tabs.map((tab) => tab.name)).toEqual(['index', 'progress', 'me'])
  })

  // Maestro flows in apps/e2e select tabs by these IDs; renaming one breaks the end-to-end tests.
  it('have the stable end-to-end test IDs', () => {
    expect(tabs.map((tab) => tab.buttonTestID)).toEqual(['tabs.bar.home', 'tabs.bar.progress', 'tabs.bar.me'])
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
