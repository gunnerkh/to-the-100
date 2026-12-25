import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ProgressBar } from './components/OnboardingParts'

describe('ProgressBar', () => {
  it.each([
    [0, '0%'],
    [0.4, '40%'],
    [1, '100%'],
    [1.5, '100%'],
    [-0.5, '0%'],
  ])('share %s fills %s: never outside the bar', async (share, width) => {
    await render(<ProgressBar share={share} testID="bar" />)
    const bar = screen.getByTestId('bar')
    expect(StyleSheet.flatten((bar.children[0] as typeof bar).props.style).width).toBe(width)
    expect(StyleSheet.flatten(bar.props.style).overflow).toBe('hidden')
  })
})
