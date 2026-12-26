import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { PhoneNumber } from './components/NeedHelpScreen/PhoneNumber'
import { crisisLines, spacing } from './consts'

let mockWidth = 360
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 3, fontScale: 2 }),
}))

// The number a card shows: to call, or to text when there is none to call.
const numbers = Object.values(crisisLines)
  .flatMap((country) => country.lines.map((line) => line.call ?? line.text?.number))
  .filter((number) => number !== undefined)

// Need help (looks-2026-12-25, notes.md 37). Jest has no layout: a digit of the bold system font is at most 0.64 of its size.
it.each([320, 360])('on a phone %s wide at 200%% text, every number fits on one line of its card, without a place to break', async (width) => {
  mockWidth = width
  expect(numbers.length).toBeGreaterThan(5)
  for (const number of numbers) {
    const { unmount } = await render(<PhoneNumber number={number} testID="number" />)
    const shown = screen.getByTestId('number')
    const { fontSize = 0 } = StyleSheet.flatten(shown.props.style)
    const digits = number.replace(/\D/g, '').length
    const size = fontSize * Math.min(2, shown.props.maxFontSizeMultiplier)
    expect(digits * 0.64 * size + (number.length - digits) * 0.4 * size).toBeLessThanOrEqual(width - 2 * spacing.screenPadding - 2 * spacing.card)
    expect(String(shown.props.children)).not.toMatch(/[ -]/)
    await unmount()
  }
})
