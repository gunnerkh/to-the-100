import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { useState } from 'react'
import { Dimensions, StyleSheet } from 'react-native'
import { ConsentCheckbox } from './components/OnboardingParts'
import { typography } from './consts'

// RF-174 (24 Dec, iPhone SE simulator, Azerbaijani at 200%): the agreement text is taller than the screen and the square
// stood beside its first line, so a tap on the visible text ticked a box nobody could see. The three agreement screens
// share this box.

const setFontScale = (fontScale: number) =>
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 375, height: 667, scale: 2, fontScale })

const onToggle = jest.fn()
const TickBox = () => {
  const [isChecked, setIsChecked] = useState(false)
  const toggle = () => {
    onToggle()
    setIsChecked((checked) => !checked)
  }
  return <ConsentCheckbox label="Agreement line" isChecked={isChecked} onToggle={toggle} testID="box" />
}

// The only other text in the box; hidden from screen readers.
const square = () => within(screen.getByTestId('box')).getByText(/^\p{Co}+$/u, { includeHiddenElements: true })

describe('the tick box (RF-174)', () => {
  beforeEach(() => onToggle.mockClear())
  afterEach(() => jest.restoreAllMocks())

  it.each([1, 1.35, 2, 3.1])('the square stands beside the last line at text scale %s', async (fontScale) => {
    setFontScale(fontScale)
    await render(<TickBox />)
    const box = StyleSheet.flatten(screen.getByTestId('box').props.style)
    const squareStyle = StyleSheet.flatten(square().props.style)
    expect(box.flexDirection).toBe('row')
    expect(box.alignItems).toBe('flex-end')
    // On the middle of that line, once the line is taller than the square. The text stops growing at 200%.
    const lastLine = typography.body * 1.4 * Math.min(fontScale, 2)
    expect(squareStyle.marginBottom).toBeCloseTo(Math.max(0, (lastLine - 30) / 2))
  })

  it('starts empty; a tap anywhere in the box ticks and unticks it', async () => {
    await render(<TickBox />)
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(onToggle).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByText('Agreement line'))
    expect(screen.getByRole('checkbox')).toBeChecked()
    await fireEvent.press(square())
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('is one tick box for a screen reader, with the text inside it', async () => {
    await render(<TickBox />)
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    expect(screen.getByRole('checkbox').props.accessible).toBe(true)
    expect(within(screen.getByRole('checkbox')).getByText('Agreement line')).toBeOnTheScreen()
    expect(square().props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no' })
  })
})
