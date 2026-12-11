import { createI18n } from '@tothe100/core-i18n'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet, type ViewStyle } from 'react-native'
import { FaceScale } from './components/CheckInCards/FaceScale'
import { MultiChoice, SingleChoice } from './components/OnboardingParts'
import { ChoiceRow } from './components/QuitPlanScreen/ChoiceRow'
import { moodFaceOptions } from './consts'

// MF-16 (Halimat's review): picking an answer must not change its size, or the answers after it move under the finger.
// The test renderer has no layout engine, so this checks what decides the outer size: border plus padding on each
// side, and a mark slot of the same size in both states. The label and font scale are the same in both states.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

const withI18n = (children: ReactNode) => <I18nextProvider i18n={createI18n({ language: 'en' })}>{children}</I18nextProvider>

const frameOf = (testID: string) => {
  const style = StyleSheet.flatten(screen.getByTestId(testID).props.style) as ViewStyle
  const border = Number(style.borderWidth ?? 0)
  return { horizontal: border + Number(style.paddingHorizontal ?? 0), vertical: border + Number(style.paddingVertical ?? 0), minHeight: style.minHeight }
}

const hidden = { includeHiddenElements: true }

const markOf = (testID: string) => {
  const slot = screen.getByTestId(`${testID}.mark`, hidden)
  const { width, height } = StyleSheet.flatten(slot.props.style) as ViewStyle
  return { width, height, hidden: slot.props.importantForAccessibility === 'no-hide-descendants' && slot.props.accessibilityElementsHidden === true }
}

const hasIcon = (testID: string, icon: string) => screen.queryByTestId(`${testID}.mark.${icon}`, hidden) !== null

const chipOptions = [
  { value: 'vegetables', label: 'Vegetables', testID: 'chip.vegetables' },
  { value: 'wholeGrains', label: 'Whole grains', testID: 'chip.wholeGrains' },
]

const Chips = ({ kind }: { kind: 'checkbox' | 'radio' }) => {
  const [selected, setSelected] = useState<string[]>([])
  const toggle = (value: string) => setSelected((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))
  return kind === 'checkbox' ? (
    <MultiChoice<string> options={chipOptions} selected={selected} onToggle={toggle} />
  ) : (
    <SingleChoice<string> options={chipOptions} selected={selected[0] ?? null} onSelect={(value) => setSelected([value])} layout="chip" />
  )
}

const Faces = () => {
  const [selected, setSelected] = useState<1 | 2 | 3 | 4 | 5 | null>(null)
  return withI18n(<FaceScale question="How do you feel today?" options={moodFaceOptions} selected={selected} onSelect={setSelected} testIDPrefix="face" />)
}

const Rows = () => {
  const [selected, setSelected] = useState(false)
  return (
    <>
      <ChoiceRow label="Today" role="radio" isSelected={selected} onPress={() => setSelected(true)} testID="row.today" />
      <ChoiceRow label="Stop the plan" role="button" onPress={() => undefined} testID="row.stop" />
    </>
  )
}

describe('answer chips (AnswerButton, MF-16)', () => {
  it('pick several: same outer size picked and unpicked, a square mark in both states', async () => {
    await render(<Chips kind="checkbox" />)
    const before = { frame: frameOf('chip.vegetables'), mark: markOf('chip.vegetables') }
    const other = { frame: frameOf('chip.wholeGrains'), mark: markOf('chip.wholeGrains') }
    expect(before.mark).toEqual({ width: 22, height: 22, hidden: true })
    expect(hasIcon('chip.vegetables', 'square-outline')).toBe(true)
    expect(before.frame.minHeight).toBeGreaterThanOrEqual(48)

    await fireEvent.press(screen.getByTestId('chip.vegetables'))

    expect(screen.getByTestId('chip.vegetables').props.accessibilityState).toMatchObject({ checked: true })
    expect({ frame: frameOf('chip.vegetables'), mark: markOf('chip.vegetables') }).toEqual(before)
    expect(hasIcon('chip.vegetables', 'checkbox')).toBe(true)
    expect(hasIcon('chip.vegetables', 'square-outline')).toBe(false)
    expect({ frame: frameOf('chip.wholeGrains'), mark: markOf('chip.wholeGrains') }).toEqual(other)
  })

  it('pick one: same outer size picked and unpicked, a radio mark in both states', async () => {
    await render(<Chips kind="radio" />)
    const before = { frame: frameOf('chip.vegetables'), mark: markOf('chip.vegetables') }
    expect(hasIcon('chip.vegetables', 'radio-button-off')).toBe(true)

    await fireEvent.press(screen.getByTestId('chip.vegetables'))

    expect({ frame: frameOf('chip.vegetables'), mark: markOf('chip.vegetables') }).toEqual(before)
    expect(hasIcon('chip.vegetables', 'checkmark-circle')).toBe(true)
  })
})

describe('quit plan choice rows (ChoiceRow, MF-16)', () => {
  it('radio rows: same outer size picked and unpicked, a radio mark in both states', async () => {
    await render(<Rows />)
    const before = { frame: frameOf('row.today'), mark: markOf('row.today') }
    expect(hasIcon('row.today', 'radio-button-off')).toBe(true)

    await fireEvent.press(screen.getByTestId('row.today'))

    expect({ frame: frameOf('row.today'), mark: markOf('row.today') }).toEqual(before)
    expect(hasIcon('row.today', 'checkmark-circle')).toBe(true)
  })

  it('button rows have no mark slot', async () => {
    await render(<Rows />)
    expect(screen.queryByTestId('row.stop.mark', hidden)).toBeNull()
  })
})

describe('face scale (FaceScale, MF-16)', () => {
  it('row of faces: same outer size picked and unpicked, an empty 20 pt slot under the word until picked', async () => {
    await render(<Faces />)
    const before = { frame: frameOf('face.4'), mark: markOf('face.4') }
    expect(before.mark).toEqual({ width: 20, height: 20, hidden: true })
    expect(screen.getByTestId('face.4.mark', hidden).children).toHaveLength(0)

    await fireEvent.press(screen.getByTestId('face.4'))

    expect({ frame: frameOf('face.4'), mark: markOf('face.4') }).toEqual(before)
    expect(hasIcon('face.4', 'checkmark-circle')).toBe(true)
  })

  it('large-text list: same outer size picked and unpicked, a radio mark in both states', async () => {
    mockFontScale = 2
    await render(<Faces />)
    const before = { frame: frameOf('face.4'), mark: markOf('face.4') }
    expect(hasIcon('face.4', 'radio-button-off')).toBe(true)

    await fireEvent.press(screen.getByTestId('face.4'))

    expect({ frame: frameOf('face.4'), mark: markOf('face.4') }).toEqual(before)
    expect(hasIcon('face.4', 'checkmark-circle')).toBe(true)
  })
})
