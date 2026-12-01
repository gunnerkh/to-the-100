import { afterEach, describe, expect, it } from 'vitest'
import { createI18n } from './createI18n'
import { installIntlPolyfills, needsPluralRulesPolyfill } from './intlPolyfills'

const nativePluralRules = Intl.PluralRules

const setPluralRules = (value: unknown): void => {
  Object.defineProperty(Intl, 'PluralRules', { value, writable: true, configurable: true })
}

// Some engines have PluralRules but not every language. Without Azerbaijani rules, az ordinals would use English ones.
class PluralRulesWithoutAzerbaijani extends nativePluralRules {
  static override supportedLocalesOf(locales: string | string[]): string[] {
    return nativePluralRules.supportedLocalesOf(locales).filter((locale) => !locale.startsWith('az'))
  }
}

describe('installIntlPolyfills', () => {
  afterEach(() => setPluralRules(nativePluralRules))

  it('replaces a PluralRules that lacks Azerbaijani', () => {
    setPluralRules(PluralRulesWithoutAzerbaijani)
    expect(needsPluralRulesPolyfill()).toBe(true)
    const i18n = createI18n({
      language: 'az',
      resources: { az: { day: '{n, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün' } },
    })
    expect(Intl.PluralRules).not.toBe(PluralRulesWithoutAzerbaijani)
    expect(i18n.t('day', { n: 3 })).toBe('3-cü gün')
  })

  it('can run more than once', () => {
    Reflect.deleteProperty(Intl, 'PluralRules')
    installIntlPolyfills()
    const installed = Intl.PluralRules
    installIntlPolyfills()
    expect(Intl.PluralRules).toBe(installed)
    expect(new Intl.PluralRules('en', { type: 'ordinal' }).select(2)).toBe('two')
  })
})
