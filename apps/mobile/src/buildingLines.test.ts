import { createI18n } from '@tothe100/core-i18n'
import { buildingA11y, buildingText } from './components/HomeScreen'

// "Building your score" on the first-score screen, the weekly review and Why my score moved (A9 case 11h).
const { t } = createI18n({ language: 'en' })
const card = (measured: number, missing: number | null) => ({ measured, total: 11, missing })

describe('the building line outside Home', () => {
  it('names the missing areas only when they are promised', () => {
    expect(buildingText(t, card(5, 1))).toBe('Building your score · add 1 more area')
    expect(buildingText(t, card(5, null))).toBe('Building your score · 5 of 11 areas measured')
    expect(buildingA11y(t, card(5, null))).not.toMatch(/add 1 more/i)
  })

  it('with nothing measured it has no number at all', () => {
    expect(buildingText(t, card(0, null))).toBe('Building your score')
    expect(buildingA11y(t, card(0, null))).not.toMatch(/\d/)
  })
})
