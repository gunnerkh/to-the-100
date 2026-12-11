import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { StyleSheet, type ViewStyle } from 'react-native'
import { MultiChoice } from './components/OnboardingParts'

// MF-16: ticking a chip must not change its size, or the chips after it move under the finger. The test renderer has
// no layout engine, so this checks what decides the outer size: border plus padding on each side, and a tick slot of
// the same size whether or not the tick is drawn. The label and font scale are the same in both states.

const options = [
  { value: 'vegetables', label: 'Vegetables', testID: 'chip.vegetables' },
  { value: 'wholeGrains', label: 'Whole grains', testID: 'chip.wholeGrains' },
] as const

type Value = (typeof options)[number]['value']

const Chips = () => {
  const [selected, setSelected] = useState<Value[]>([])
  return (
    <MultiChoice<Value>
      options={options.map((option) => ({ ...option }))}
      selected={selected}
      onToggle={(value) => setSelected((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))}
    />
  )
}

const frameOf = (testID: string) => {
  const style = StyleSheet.flatten(screen.getByTestId(testID).props.style) as ViewStyle
  const border = Number(style.borderWidth ?? 0)
  return {
    horizontal: border + Number(style.paddingHorizontal ?? 0),
    vertical: border + Number(style.paddingVertical ?? 0),
    minHeight: style.minHeight,
  }
}

const tickSlotOf = (testID: string) => {
  const slot = screen.getByTestId(`${testID}.tick`, { includeHiddenElements: true })
  const { width, height } = StyleSheet.flatten(slot.props.style) as ViewStyle
  return { width, height, hasIcon: (slot.children ?? []).length > 0 }
}

describe('choice chip (MF-16)', () => {
  it('keeps the same outer size when ticked: the border grows inward, never outward', async () => {
    await render(<Chips />)
    const before = frameOf('chip.vegetables')

    await fireEvent.press(screen.getByTestId('chip.vegetables'))

    expect(screen.getByTestId('chip.vegetables').props.accessibilityState).toMatchObject({ checked: true })
    expect(frameOf('chip.vegetables')).toEqual(before)
    expect(before.minHeight).toBeGreaterThanOrEqual(48)
  })

  it('reserves the tick slot when not ticked, so only the icon inside it changes', async () => {
    await render(<Chips />)
    const before = tickSlotOf('chip.vegetables')
    expect(before).toMatchObject({ width: 22, height: 22, hasIcon: false })

    await fireEvent.press(screen.getByTestId('chip.vegetables'))

    expect(tickSlotOf('chip.vegetables')).toEqual({ ...before, hasIcon: true })
  })

  it('leaves the other chips as they were', async () => {
    await render(<Chips />)
    const other = { frame: frameOf('chip.wholeGrains'), tick: tickSlotOf('chip.wholeGrains') }

    await fireEvent.press(screen.getByTestId('chip.vegetables'))

    expect({ frame: frameOf('chip.wholeGrains'), tick: tickSlotOf('chip.wholeGrains') }).toEqual(other)
  })
})
