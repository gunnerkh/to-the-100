import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { defaultHealthNumberSettings, type HealthNumberInput } from '@tothe100/platform-storage'
import { AccessibilityInfo, ScrollView, StyleSheet } from 'react-native'
import { setUpCheckIn } from './checkInTestHarness'
import { HealthNumberEntryScreen } from './components'

// The calendar of a new reading (docs/design/health-numbers.md 4.6; section 13, cases 21 to 21c). Today is Sunday
// 27 December 2026, as in the pictures.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
// The test renderer has no native views, so here findNodeHandle answers with the view's test ID or its text.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string; children?: unknown } } | null) => view?.props?.testID ?? view?.props?.children ?? null },
    jest.requireActual('react-native'),
  ),
)

let clock: Date
beforeEach(() => {
  jest.useFakeTimers()
  mockFontScale = 1
  clock = new Date(2026, 11, 27, 15, 0)
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

const at = (part: string) => `healthNumbers.when.calendar.${part}`
const settle = async () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
  await settle()
}
const when = () => screen.getByTestId('healthNumbers.add.when')
const chosen = () => screen.getByTestId(at('chosen'))
const days = () => screen.getAllByTestId(/^healthNumbers\.when\.calendar\.day\d+$/)
const isThere = (testID: string) => screen.queryByTestId(testID) !== null

type Options = { language?: 'en' | 'az' | 'ja'; region?: string; typed?: boolean }

const open = async ({ language = 'en', region = 'GB', typed = false }: Options = {}) => {
  const saved: HealthNumberInput[] = []
  const services = {
    loadPreferences: async () => ({ settings: defaultHealthNumberSettings, lastTypes: {} }),
    saveReading: async (reading: HealthNumberInput) => void saved.push(reading),
    changeReading: async () => true,
    answerImported: async () => true,
    deleteReading: async () => undefined,
    rememberUnit: async () => undefined,
    leaveOutBloodSugar: async () => undefined,
    openDialler: async () => undefined,
  }
  const harness = setUpCheckIn({ consent: true, language, services: { region, now: () => clock } })
  await render(
    <harness.Providers>
      <HealthNumberEntryScreen number="bloodPressure" services={services} onClose={() => undefined} onHome={() => undefined} />
    </harness.Providers>,
  )
  await settle()
  if (typed) {
    await fireEvent.changeText(screen.getByTestId('healthNumbers.add.top'), '128')
    await fireEvent.changeText(screen.getByTestId('healthNumbers.add.bottom'), '82')
  }
  await press('healthNumbers.add.when')
  return { saved }
}
const openCalendar = async (options?: Options) => {
  const entry = await open(options)
  await press('healthNumbers.when.option.otherDay')
  return entry
}
const passMidnight = async () => {
  clock = new Date(2026, 11, 28, 0, 1)
  await act(async () => void (await jest.advanceTimersByTimeAsync(10 * 60 * 60 * 1000)))
}

it('any day in five years: month name, year, month, day, Done (21a)', async () => {
  const { saved } = await openCalendar({ typed: true })
  expect(within(screen.getByTestId(at('month'))).getByText('December 2026')).toBeTruthy()
  await press(at('month'))
  expect(screen.getByTestId('healthNumbers.when.year.y2026')).toBeSelected()
  await press('healthNumbers.when.year.y2025')
  // A year is only marked.
  expect(screen.getByTestId('healthNumbers.when.year.y2025')).toBeSelected()
  await press('healthNumbers.when.month.m9')
  expect(within(screen.getByTestId(at('month'))).getByText('September 2025')).toBeTruthy()
  expect(chosen()).toHaveTextContent(/27 December 2026/)
  await press(at('day14'))
  expect(chosen()).toHaveTextContent(/^Sunday,? 14 September 2025$/)
  expect(when()).toHaveTextContent('Today · Change')
  await press(at('done'))
  expect(isThere('healthNumbers.when.sheet')).toBe(false)
  expect(when()).toHaveTextContent('14 September 2025 · Change')

  await press('healthNumbers.add.when')
  expect(screen.getByTestId('healthNumbers.when.option.otherDay')).toBeSelected()
  expect(screen.getByTestId('healthNumbers.when.option.otherDay').props.accessibilityLabel).toBe('Another day, 14 September 2025')
  await press('healthNumbers.when.option.otherDay')
  expect(screen.getByTestId(at('day14'))).toBeSelected()
  await press(at('day20'))
  await press(at('back'))
  await press('healthNumbers.when.done')
  expect(when()).toHaveTextContent('14 September 2025 · Change')
  await press('healthNumbers.add.next')
  await press('healthNumbers.add.target.yes')
  await press('healthNumbers.add.save')
  expect(saved.map(({ measuredOn }) => measuredOn)).toEqual(['2025-09-14'])
})

it('nothing after today and nothing before the same day five years ago; the arrow at each end is gone (21)', async () => {
  await openCalendar()
  expect(days()).toHaveLength(27)
  expect(isThere(at('next'))).toBe(false)
  await press(at('previous'))
  expect(isThere(at('next'))).toBe(true)
  await press(at('month'))
  expect(screen.getAllByTestId(/when\.year\.y\d+$/).map(({ props }) => props.testID.slice(-4))).toEqual(['2026', '2025', '2024', '2023', '2022', '2021'])
  await press('healthNumbers.when.year.y2021')
  expect(screen.getAllByTestId(/when\.month\.m\d+$/)).toHaveLength(1)
  await press('healthNumbers.when.month.m12')
  expect(days().map(({ props }) => props.testID)).toEqual([27, 28, 29, 30, 31].map((day) => at(`day${day}`)))
  expect(isThere(at('previous'))).toBe(false)
})

it('Android Back goes one page back, then closes the window', async () => {
  await openCalendar()
  await press(at('month'))
  const back = async () => {
    await fireEvent(screen.getByTestId('healthNumbers.when.sheet'), 'requestClose')
    await settle()
  }
  await back()
  expect(isThere(at('done'))).toBe(true)
  await back()
  expect(isThere('healthNumbers.when.option.today')).toBe(true)
  await back()
  expect(isThere('healthNumbers.when.sheet')).toBe(false)
  expect(when()).toHaveTextContent('Today · Change')
})

describe('open over midnight', () => {
  it('nothing typed or tapped: the calendar follows the day', async () => {
    await openCalendar()
    await passMidnight()
    expect(days()).toHaveLength(28)
    expect(screen.getByTestId(at('day28'))).toBeSelected()
    await press(at('done'))
    expect(when()).toHaveTextContent('Today · Change')
  })

  it('a day tapped before midnight stays chosen', async () => {
    await openCalendar()
    await press(at('day27'))
    await passMidnight()
    expect(screen.getByTestId(at('day27'))).toBeSelected()
    await press(at('done'))
    expect(when()).toHaveTextContent('Yesterday · Change')
  })

  it('the first day of the five years, tapped before midnight, stays in the calendar and is what Done takes', async () => {
    await openCalendar()
    await press(at('month'))
    await press('healthNumbers.when.year.y2021')
    await press('healthNumbers.when.month.m12')
    await press(at('day27'))
    await passMidnight()
    expect(screen.getByTestId(at('day27'))).toBeSelected()
    await press(at('done'))
    expect(when()).toHaveTextContent('27 December 2021 · Change')
  })

  it('a typed reading keeps its date, and the calendar opens on it when it is older than yesterday', async () => {
    await open({ typed: true })
    await press('healthNumbers.when.option.yesterday')
    await passMidnight()
    expect(within(screen.getByTestId('healthNumbers.when.option.otherDay')).getByText('26 December 2026')).toBeTruthy()
    await press('healthNumbers.when.option.otherDay')
    expect(screen.getByTestId(at('day26'))).toBeSelected()
  })
})

describe('screen reader', () => {
  it('each day says its full date and whether it is chosen, the arrows and the month name what they do (21c)', async () => {
    await openCalendar()
    expect(screen.getByTestId(at('day14')).props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: expect.stringMatching(/^Monday,? 14 December 2026$/), accessibilityState: { selected: false } })
    expect(screen.getByTestId(at('day27')).props.accessibilityState).toEqual({ selected: true })
    expect(screen.getByTestId(at('previous')).props.accessibilityLabel).toBe('Previous month')
    expect(screen.getByTestId(at('month')).props.accessibilityLabel).toBe('December 2026. Choose month and year')
    // The short weekday names add nothing to that.
    expect(isThere(at('weekdays'))).toBe(false)
  })

  it('an arrow announces the month and keeps the focus; when it goes away, the focus moves to the month name', async () => {
    await openCalendar()
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    announce.mockClear()
    focus.mockClear()
    await press(at('previous'))
    expect(announce.mock.calls).toEqual([['November 2026']])
    expect(focus).not.toHaveBeenCalled()
    await press(at('next'))
    expect(announce).toHaveBeenCalledTimes(1)
    expect(focus.mock.calls).toEqual([[at('month')]])
  })

  it('the focus: the title of the calendar, "Year", and after a month the month name', async () => {
    await open()
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    focus.mockClear()
    await press('healthNumbers.when.option.otherDay')
    await press(at('month'))
    await press('healthNumbers.when.month.m3')
    await press(at('back'))
    expect(focus.mock.calls.flat()).toEqual(['Date measured', 'Year', at('month'), 'Date measured'])
  })
})

describe('room (21c)', () => {
  it.each([
    ['az', 'AZ', 'B.', 'Sentyabr 2025'],
    ['ja', 'JP', '土', '2025年9月'],
  ] as const)('%s: the week ends on its own day, and the month has its own words', async (language, region, lastWeekday, monthName) => {
    await openCalendar({ language, region })
    const weekdays = within(screen.getByTestId(at('weekdays'), { includeHiddenElements: true })).getAllByText(/.+/, { includeHiddenElements: true })
    expect(weekdays).toHaveLength(7)
    expect(weekdays.at(-1)).toHaveTextContent(lastWeekday)
    await press(at('month'))
    await press('healthNumbers.when.year.y2025')
    await press('healthNumbers.when.month.m9')
    expect(within(screen.getByTestId(at('month'))).getByText(monthName)).toBeTruthy()
  })

  it('seven days of 48 pt fit in 360 pt', async () => {
    await openCalendar()
    const sides = StyleSheet.flatten(screen.getByTestId('healthNumbers.when.scroll').props.contentContainerStyle)
    const sheet = StyleSheet.flatten(screen.getByTestId('healthNumbers.when.sheet').props.style)
    expect((360 - 2 * sides.paddingHorizontal) / 7).toBeGreaterThanOrEqual(48)
    expect([sheet.borderWidth, sheet.borderLeftWidth]).toEqual([undefined, undefined])
    expect(StyleSheet.flatten(screen.getByTestId(at('day14')).props.style).height).toBe(48)
    expect(StyleSheet.flatten(screen.getByTestId(at('weeks')).props.style).minHeight).toBe(6 * 48)
  })

  it('at 200% the days stop at 150% and the weekdays at 120%; the chosen day in words grows on', async () => {
    mockFontScale = 2
    await openCalendar()
    expect(StyleSheet.flatten(screen.getByTestId(at('day14')).props.style).height).toBe(56)
    // Six weeks here too, or the arrows move between two months.
    expect(StyleSheet.flatten(screen.getByTestId(at('weeks')).props.style).minHeight).toBe(6 * 56)
    expect(within(screen.getByTestId(at('day14'))).getByText('14').props.maxFontSizeMultiplier).toBe(1.5)
    expect(within(screen.getByTestId(at('weekdays'), { includeHiddenElements: true })).getAllByText(/.+/, { includeHiddenElements: true })[0]?.props.maxFontSizeMultiplier).toBe(1.2)
    expect(chosen().props.maxFontSizeMultiplier).toBe(2)
  })

  it.each([
    [1.4, undefined],
    [1.5, 2 * 23 * 1.5],
    [2, 2 * 23 * 2],
    [3, 2 * 23 * 2],
  ])('text at %s: the chosen day in words keeps the room %s', async (fontScale, room) => {
    mockFontScale = fontScale
    await openCalendar()
    expect(StyleSheet.flatten(screen.getByTestId(at('chosenRoom')).props.style)?.minHeight).toBe(room)
  })

  // 2021 starts on 27 December here, so it has one month.
  it.each([
    [1, 12],
    [1.3, 12],
    [1.5, 1],
  ])('text at %s: a year with one month has the room of %s', async (fontScale, places) => {
    mockFontScale = fontScale
    await openCalendar()
    await press(at('month'))
    await press('healthNumbers.when.year.y2021')
    expect(screen.getAllByTestId(/^healthNumbers\.when\.month\.m\d+$/)).toHaveLength(1)
    expect(screen.getAllByTestId('healthNumbers.when.month.place', { includeHiddenElements: true })).toHaveLength(places)
    // Nothing more to find for a screen reader.
    expect(within(screen.getByTestId('healthNumbers.when.scroll')).getAllByRole('button')).toHaveLength(2)
  })

  it('large text: opens with the chosen day in view, once', async () => {
    mockFontScale = 2
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, 'scrollTo').mockImplementation(() => undefined)
    await openCalendar()
    scrollTo.mockClear()
    const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 336, height } } })
    await fireEvent(screen.getByTestId('healthNumbers.when.scroll'), 'layout', layout(0, 400))
    await fireEvent(screen.getByTestId(at('weeks')), 'layout', layout(200, 224))
    await fireEvent(screen.getByTestId(at('day27')), 'layout', layout(168, 56))
    expect(scrollTo.mock.calls).toEqual([[{ y: 32, animated: false }]])
  })
})
