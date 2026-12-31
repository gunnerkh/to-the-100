import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { DrinkSizes, drinkSizesOf } from './components'
import { joinCharacters } from './japaneseBreaks'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

const open = async (language: string) => {
  const i18n = createI18n({ language })
  await render(
    <I18nextProvider i18n={i18n}>
      <DrinkSizes testID="checkIn.drinks.sizes" />
    </I18nextProvider>,
  )
  await fireEvent.press(screen.getByTestId('checkIn.drinks.sizes'))
  return i18n
}

// The drink sizes, one per line (docs/design/alcohol-questions.md 5).
describe('"See drink sizes"', () => {
  it('splits a list into its sizes', () => {
    expect(drinkSizesOf('Beer (5%) | 250 ml\nWine (12%) | 100 ml')).toEqual([
      { drink: 'Beer (5%)', amount: '250 ml' },
      { drink: 'Wine (12%)', amount: '100 ml' },
    ])
  })

  it.each(supportedLanguages)('%s: every size is one line and one element, and "|" is never shown', async (language) => {
    const { t } = await open(language)
    for (const key of ['checkIn.drinks.oneDrinkExamples', 'checkIn.drinks.containerCounts'] as const) {
      for (const { drink, amount } of drinkSizesOf(t(key))) {
        const line = screen.getByLabelText(`${drink}, ${amount}`)
        const asDrawn = { normalizer: (text: string) => text }
        expect(within(line).getByText(drink, asDrawn)).toBeOnTheScreen()
        expect(within(line).getByText(amount, asDrawn)).toBeOnTheScreen()
      }
    }
    expect(screen.getByText(t('checkIn.drinks.strongerDrinks'))).toBeOnTheScreen()
    expect(screen.queryByText(/\|/)).toBeNull()
  })

  it('Japanese: the heading breaks between its words only, and a screen reader gets the plain text', async () => {
    const { t } = await open('ja')
    const words = ['1ドリンク', '（純アルコール', '約10g）']
    expect(words.join('')).toBe(t('checkIn.drinks.oneDrinkTitle'))
    expect(screen.getByText(words.map(joinCharacters).join(''), { normalizer: (text) => text })).toHaveProp('accessibilityLabel', words.join(''))
  })

  it('from 150% text the amount always stands under its drink', async () => {
    const directionOf = () => StyleSheet.flatten(screen.getByLabelText('Wine (12%), 100\u00A0ml').props.style).flexDirection
    await open('en')
    expect(directionOf()).toBe('row')
    await screen.unmount()
    mockFontScale = 1.5
    await open('en')
    expect(directionOf()).toBeUndefined()
  })
})
