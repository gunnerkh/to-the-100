import { render, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactElement } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { FaceScale } from './components/CheckInCards'
import { GardenDrawing, PhoneDrawing, TeaDrawing } from './components/Drawings'
import { ScoreRingBlock, type ScoreRingCard } from './components/HomeScreen'
import { colors, moodFaceOptions, scoreRing, type ColorScheme } from './consts'

let mockScheme: ColorScheme = 'light'
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

const hidden = { includeHiddenElements: true }
const show = (element: ReactElement) => render(<I18nextProvider i18n={createI18n({ language: 'en' })}>{element}</I18nextProvider>)
const has = (testID: string): boolean => screen.queryByTestId(testID, hidden) !== null

beforeEach(() => {
  mockScheme = 'light'
  mockFontScale = 1
})

describe('illustrations', () => {
  it.each(['light', 'dark'] as const)('%s: screen readers skip every picture', async (scheme) => {
    mockScheme = scheme
    await show(
      <>
        <GardenDrawing testID="garden" />
        <PhoneDrawing testID="phone" />
        <TeaDrawing testID="tea" />
      </>,
    )
    for (const testID of ['garden', 'phone', 'tea']) {
      expect(screen.queryByTestId(testID)).toBeNull()
      expect(screen.getByTestId(testID, hidden).props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' })
    }
  })

  it('the garden has a sun in the morning, and in dark a moon and no sun', async () => {
    await show(<GardenDrawing />)
    expect([has('drawing.garden.sun'), has('drawing.garden.moon')]).toEqual([true, false])
    mockScheme = 'dark'
    await show(<GardenDrawing />)
    expect([has('drawing.garden.sun'), has('drawing.garden.moon')]).toEqual([false, true])
  })
})

describe('the five faces', () => {
  // The two lowest faces looked the same in the app (25 Dec, simulator).
  it('only the lowest face rests its eyes', async () => {
    await show(<FaceScale question="How do you feel today?" options={moodFaceOptions} selected={null} onSelect={jest.fn()} testIDPrefix="mood" />)
    const resting = moodFaceOptions.map(({ id }) => within(screen.getByTestId(`mood.${id}.face`, hidden)).queryByTestId('drawing.face.restingEyes', hidden) !== null)
    expect(resting).toEqual([true, false, false, false, false])
  })

  it.each([1, 1.5, 2])('text size %p: a drawn face and its word in every answer, lowest first; only the answer is read', async (fontScale) => {
    mockFontScale = fontScale
    await show(<FaceScale question="How do you feel today?" options={moodFaceOptions} selected={null} onSelect={jest.fn()} testIDPrefix="mood" />)
    const answers = screen.getAllByRole('radio')
    expect(answers.map((answer) => answer.props.accessibilityLabel as string)).toEqual([
      'Very low, 1 of 5',
      'Low, 2 of 5',
      'Okay, 3 of 5',
      'Happy, 4 of 5',
      'Very happy, 5 of 5',
    ])
    for (const { id } of moodFaceOptions) {
      const face = within(screen.getByTestId(`mood.${id}`)).getByTestId(`mood.${id}.face`, hidden)
      expect(face.props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' })
    }
    const { flexDirection, minHeight } = StyleSheet.flatten(answers[0]?.props.style)
    if (fontScale >= 1.5) expect({ flexDirection, minHeight }).toEqual({ flexDirection: 'row', minHeight: 56 })
  })
})

describe('the score sun', () => {
  const parts = ['sun', 'arc', 'sprout', 'paused'] as const
  const states: [string, ScoreRingCard, (typeof parts)[number][]][] = [
    ['a score', { kind: 'number', score: 68 }, ['sun', 'arc']],
    ['a score of 0: the sun, no arc', { kind: 'number', score: 0 }, ['sun']],
    ['no area yet', { kind: 'building', measured: 0, total: 11 }, ['sprout']],
    ['5 of 11 areas', { kind: 'building', measured: 5, total: 11 }, []],
    ['paused', { kind: 'paused' }, ['paused']],
    ['consent off', { kind: 'off' }, []],
    ['loading', { kind: 'loading' }, []],
  ]

  it.each(states)('%s', async (_name, card, shown) => {
    await show(<ScoreRingBlock card={card} layout="default" testID="ring" />)
    expect(parts.filter((part) => has(`ring.${part}`))).toEqual(shown)
    expect(screen.getByTestId('ring', hidden).props.importantForAccessibility).toBe('no-hide-descendants')
  })

  it.each(['light', 'dark'] as const)('%s: the number has the colour made for the sun', async (scheme) => {
    mockScheme = scheme
    await show(<ScoreRingBlock card={{ kind: 'number', score: 68 }} layout="default" numberTestID="number" />)
    expect(StyleSheet.flatten(screen.getByTestId('number', hidden).props.style)).toMatchObject({ color: colors[scheme].onSun, fontSize: 39 })
  })

  it('large text: 150 pt, with "out of 100" beside it or, where it does not fit, under it', async () => {
    await show(<ScoreRingBlock card={{ kind: 'number', score: 68 }} layout="large" testID="ring" />)
    const ring = screen.getByTestId('ring', hidden)
    expect(StyleSheet.flatten(ring.props.style)).toMatchObject({ width: scoreRing.large.size, height: 150 })
    expect(StyleSheet.flatten(ring.parent?.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
  })
})
