import { act, fireEvent, screen, within } from '@testing-library/react-native'
import type { HealthNumberInput } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, StyleSheet, Text } from 'react-native'
import AreaRoute from './app/area/[pillar]/index'
import ReadingRoute from './app/health-numbers/[id]'
import AddReadingRoute from './app/health-numbers/add'
import PastReadingsRoute from './app/health-numbers/index'
import { newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import type { ChangeSignal } from './changeSignal'
import { HealthNumbersToastHost, healthNumbersToast } from './components'
import { useCheckIn, useOnboarding } from './hooks'
import { createPastReadingsStore, type PastReadingsStore } from './pastReadings'
import { openTestDatabase } from './sync/testDatabase'

// All readings, change and delete with the app's own routes, stores and database (docs/design/health-numbers.md 6, 7 and
// 13, cases 29 to 36). Now is Wednesday 2 December 2026.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
// The test renderer has no native views, so here findNodeHandle answers with the view's test ID or its text.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string; children?: unknown } } | null) => view?.props?.testID ?? view?.props?.children ?? null },
    jest.requireActual('react-native'),
  ),
)

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>
type Fails = { waits?: boolean; read: boolean; change: boolean; remove: boolean }
let mockApp: App
let mockFails: Fails
let mockRequested: string[]

const mockReadings = (): App['readings'] => ({
  ...mockApp.readings,
  listReadings: async () => (mockFails.waits ? new Promise<never>(() => undefined) : mockFails.read ? Promise.reject(new Error('disk')) : mockApp.readings.listReadings()),
  updateReading: async (...values) => (mockFails.change ? Promise.reject(new Error('disk')) : mockApp.readings.updateReading(...values)),
  deleteReading: async (...values) => (mockFails.remove ? Promise.reject(new Error('disk')) : mockApp.readings.deleteReading(...values)),
})
const mockSignal: ChangeSignal = { notify: () => mockApp.readingChanges.notify(), subscribe: (listener) => mockApp.readingChanges.subscribe(listener) }
const mockOpenStore = async (): Promise<PastReadingsStore> => createPastReadingsStore(mockReadings(), { onExternalChange: mockSignal.subscribe })
jest.mock('./onboardingServices', () => ({
  openAppPastReadingsStore: () => mockOpenStore(),
  appReadingChanges: { notify: () => mockSignal.notify() },
  openAppSync: async () => ({
    healthNumbers: mockReadings(),
    healthNumberSettings: mockApp.readingSettings,
    deviceId: 'device',
    request: (reason: string) => mockRequested.push(reason),
    recordEvent: async () => undefined,
  }),
}))

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockFontScale = 1
  mockFails = { read: false, change: false, remove: false }
  mockRequested = []
})
afterEach(() => {
  healthNumbersToast.dismiss()
  jest.restoreAllMocks()
})

// Twice: the database answers between timers, and the focus moves a frame after the return.
const settle = async () => {
  for (let round = 0; round < 2; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const type = async (testID: string, text: string) => void (await fireEvent.changeText(await screen.findByTestId(testID), text))

const pressure = (measuredOn: string, value: number, change: Partial<HealthNumberInput> = {}): HealthNumberInput => ({
  numberType: 'blood_pressure',
  value,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn,
  inTargetRange: 'yes',
  source: 'manual',
  ...change,
})
const hba1c: HealthNumberInput = { numberType: 'hba1c', value: 39, valueSecondary: null, unit: 'mmol/mol', measuredOn: '2026-10-05', inTargetRange: 'not_sure', source: 'lab_photo' }

type Setup = { readings?: HealthNumberInput[]; url?: string; consent?: boolean; language?: 'en' | 'az' | 'ja' }

const start = async ({ readings = [], url = '/health-numbers', consent, language }: Setup = {}) => {
  mockApp = await setUpAreasToAdd({ consent, language })
  const ids: string[] = []
  for (const [index, input] of readings.entries()) {
    ids.push((await mockApp.readings.insertReading(input, { updatedAt: `2026-12-01T10:00:${String(index).padStart(2, '0')}.000Z`, newId: newTestId })).id)
  }
  await mockApp.db.run('DELETE FROM sync_outbox')
  const seen: { score?: ReturnType<typeof useCheckIn>['score']; onboarding?: ReturnType<typeof useOnboarding> } = {}
  const Probe = () => {
    seen.score = useCheckIn().score
    seen.onboarding = useOnboarding()
    return null
  }
  const app = mockApp
  const Layout = () => (
    <app.Providers>
      <Stack screenOptions={{ headerShown: false }} />
      <HealthNumbersToastHost />
      <Probe />
    </app.Providers>
  )
  const view = await renderRouter(
    {
      _layout: Layout,
      index: () => <Text>Home</Text>,
      'area/[pillar]/index': AreaRoute,
      'health-numbers/index': PastReadingsRoute,
      'health-numbers/[id]': ReadingRoute,
      'health-numbers/add': AddReadingRoute,
    },
    { initialUrl: url.replace('$0', ids[0] ?? '') },
  )
  await settle()
  const points = () => {
    const pillar = seen.score?.status === 'ready' ? seen.score.result.pillars.find(({ id }) => id === 'healthNumbers') : undefined
    return pillar?.components.find(({ id }) => id === 'bloodPressure')?.earned ?? null
  }
  return { ...mockApp, ids, seen, points, path: () => view.getPathname() }
}

const plain = (text: string) => text.replace(/\u00A0/g, ' ')
const row = (position: number, number = 'bloodPressure') => `healthNumbers.list.reading.${number}.${position}`
const labelOf = (testID: string) => plain(screen.getByTestId(testID).props.accessibilityLabel)
// The preset mocks it already, so earlier calls stay without mockClear.
const spyFocus = () => {
  const spy = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  spy.mockClear()
  return spy
}
const lastFocus = (spy: ReturnType<typeof spyFocus>) => spy.mock.calls.at(-1)?.[0]
const target = 'In the target range your doctor gave you'

describe('the list', () => {
  it('shows every reading by number, newest first, with its own lines and one screen-reader label', async () => {
    await start({ readings: [pressure('2025-09-14', 126), pressure('2026-11-30', 128), hba1c] })
    expect(labelOf(row(1))).toBe(`Blood pressure, 128 over 82 millimetres of mercury. 30 November 2026. ${target}: Yes`)
    expect(labelOf(row(2))).toContain('14 September 2025')
    expect(labelOf(row(1, 'bloodSugar'))).toBe(`HbA1c, 39 millimoles per mole. 5 October 2026. ${target}: Not sure. From a lab report`)
    expect(screen.getByText('HbA1c · 39\u00A0mmol/mol')).toBeTruthy()
    expect(screen.getByText('128/82\u00A0mmHg')).toBeTruthy()
    expect(screen.getByText('From a lab report')).toBeTruthy()
    expect(within(screen.getByTestId('healthNumbers.list.section.cholesterol')).getByText('Not added yet')).toBeTruthy()
    expect(screen.getByTestId('healthNumbers.list.label.helper')).toHaveTextContent(/^The latest reading of each number counts/)
  })

  it('without readings: three "Not added yet", each "Add" opens that number, and "Add a reading" the chooser', async () => {
    const { path } = await start()
    expect(screen.getAllByText('Not added yet')).toHaveLength(3)
    expect(screen.getByTestId('healthNumbers.list.label.helper')).toBeTruthy()
    await press('healthNumbers.list.section.cholesterol.add')
    expect(path()).toBe('/health-numbers/add')
    expect(screen.getByTestId('healthNumbers.add.title')).toHaveTextContent('Cholesterol')
    await press('healthNumbers.add.back')
    await press('healthNumbers.list.add')
    expect(path()).toBe('/health-numbers/add')
    expect(screen.getByTestId('healthNumbers.add.choose.bloodSugar')).toBeTruthy()
  })

  it('25 readings: 20, then "Show older" shows the rest and focus goes to the 21st', async () => {
    const day = (index: number) => `2026-11-${String(index + 1).padStart(2, '0')}`
    await start({ readings: Array.from({ length: 25 }, (_, index) => pressure(day(index), 120 + index)) })
    expect(screen.getByTestId(row(20))).toBeTruthy()
    expect(screen.queryByTestId(row(21))).toBeNull()
    const focus = spyFocus()
    await press('healthNumbers.list.section.bloodPressure.showOlder')
    expect(screen.getByTestId(row(25))).toBeTruthy()
    expect(screen.queryByTestId('healthNumbers.list.section.bloodPressure.showOlder')).toBeNull()
    expect(lastFocus(focus)).toBe(row(21))
  })

  it('a failed read: the message and "Try again"; a later failed read keeps the list', async () => {
    mockFails.read = true
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    expect(screen.getByTestId('healthNumbers.list.state.loadError')).toHaveTextContent(/Couldn't load your readings/)
    mockFails.read = false
    await press('healthNumbers.list.tryAgain')
    expect(screen.getByTestId(row(1))).toBeTruthy()
    mockFails.read = true
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(screen.getByTestId(row(1))).toBeTruthy()
  })

  it('while it loads: still rows that say "Loading…", with the word itself after a second', async () => {
    mockFails.waits = true
    await start({ readings: [pressure('2026-11-30', 128)] })
    expect(screen.getByTestId('healthNumbers.list.state.loading').props.accessibilityLabel).toBe('Loading…')
    expect(screen.queryByText('Loading…')).toBeNull()
    await act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
    expect(screen.getByText('Loading…')).toBeTruthy()
  })

  it('without the health agreement both pages go to Home', async () => {
    const { path } = await start({ consent: false })
    expect(path()).toBe('/')
    await act(async () => router.push('/health-numbers/some-id'))
    await settle()
    expect(path()).toBe('/')
  })

  it('the health agreement turned off with the delete window open: Home, and nothing of the reading is left on screen', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await press('healthNumbers.edit.button.delete')
    await act(async () => app.seen.onboarding?.recordHealthConsent(false, 'en'))
    await settle()
    expect(app.path()).toBe('/')
    expect(screen.queryByTestId('healthNumbers.delete')).toBeNull()
    expect(screen.queryByText(/128/)).toBeNull()
  })

  it('200% text: the title grows to 150%, everything else to 200%', async () => {
    mockFontScale = 2
    await start({ readings: [pressure('2026-11-30', 128)] })
    expect(screen.getByTestId('healthNumbers.list.title').props.maxFontSizeMultiplier).toBe(1.5)
    expect(screen.getByTestId('healthNumbers.list.label.helper').props.maxFontSizeMultiplier).toBe(2)
    expect(StyleSheet.flatten(screen.getByTestId(row(1)).props.style).height).toBeUndefined()
  })
})

describe('changing a reading', () => {
  const changeTop = async (value: string) => {
    await type('healthNumbers.add.top', value)
    await press('healthNumbers.add.next')
  }

  it('saves on the same row with the stored answer chosen, updates the list, and focus returns to the row (33)', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128, { source: 'lab_photo' })] })
    await press(row(1))
    expect(screen.getByTestId('healthNumbers.edit.title')).toHaveTextContent('Change reading')
    expect(screen.getByTestId('healthNumbers.add.top').props.value).toBe('128')
    expect(screen.getByTestId('healthNumbers.add.top').props.autoFocus).toBeFalsy()
    await changeTop('124')
    expect(screen.getByTestId('healthNumbers.add.target.yes')).toBeSelected()
    const focus = spyFocus()
    await press('healthNumbers.add.save')
    expect(app.path()).toBe('/health-numbers')
    expect(labelOf(row(1))).toContain('124 over 82')
    expect(lastFocus(focus)).toBe(row(1))
    expect(await app.readings.listReadings()).toEqual([expect.objectContaining({ id: app.ids[0], value: 124, source: 'lab_photo', measuredOn: '2026-11-30' })])
    expect(await app.queued()).toEqual(['health_numbers'])
    expect(mockRequested).toEqual(['recordSaved'])
    expect(screen.getByText('Reading saved.')).toBeTruthy()
  })

  it('a new answer changes the score', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    expect(app.points()).toBeGreaterThan(0)
    await press(row(1))
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.no')
    await press('healthNumbers.add.save')
    expect(app.points()).toBeNull()
    expect(labelOf(row(1))).toContain(`${target}: No`)
  })

  it('an older saved date stays a choice after another is tapped, and is saved unchanged (33a)', async () => {
    const app = await start({ readings: [pressure('2026-11-10', 128)] })
    await press(row(1))
    expect(screen.getByTestId('healthNumbers.add.when')).toHaveTextContent('10 November 2026 · Change')
    await press('healthNumbers.add.when')
    expect(screen.getByTestId('healthNumbers.when.option.savedDate')).toBeSelected()
    await press('healthNumbers.when.option.today')
    await press('healthNumbers.when.done')
    expect(screen.getByTestId('healthNumbers.add.when')).toHaveTextContent('Today · Change')
    await press('healthNumbers.add.when')
    await press('healthNumbers.when.option.savedDate')
    await press('healthNumbers.when.done')
    await press('healthNumbers.add.next')
    expect(screen.getByText('128/82 mmHg · 10 November 2026')).toBeTruthy()
    await press('healthNumbers.add.save')
    expect((await app.readings.listReadings())[0]?.measuredOn).toBe('2026-11-10')
  })

  it('a reading from yesterday has only Today and Yesterday', async () => {
    await start({ readings: [pressure('2026-12-01', 128)] })
    await press(row(1))
    await press('healthNumbers.add.when')
    expect(screen.getByTestId('healthNumbers.when.option.yesterday')).toBeSelected()
    expect(screen.queryByTestId('healthNumbers.when.option.savedDate')).toBeNull()
  })

  it('Back asks only after a change', async () => {
    const { path } = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await press('healthNumbers.add.back')
    expect(path()).toBe('/health-numbers')
    await press(row(1))
    await type('healthNumbers.add.top', '124')
    await press('healthNumbers.add.back')
    expect(screen.getByText('Discard your changes?')).toBeTruthy()
    await press('healthNumbers.discard.button.confirm')
    expect(path()).toBe('/health-numbers')
    expect(labelOf(row(1))).toContain('128 over 82')
  })

  it('an unusual value asks before saving (34)', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await changeTop('190')
    await press('healthNumbers.add.save')
    expect(screen.getByText('Please check this reading')).toBeTruthy()
    expect((await app.readings.listReadings())[0]?.value).toBe(128)
  })

  it("an unusual value of another day has only the doctor's line, by the date of the reading (34)", async () => {
    await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await changeTop('190')
    await press('healthNumbers.add.save')
    expect(screen.getByTestId('healthNumbers.check.confirm.line.doctor')).toBeTruthy()
    expect(screen.queryByTestId('healthNumbers.check.confirm.line.urgent')).toBeNull()
    expect(screen.queryByTestId('healthNumbers.check.confirm.button.call')).toBeNull()
  })

  it('blood sugar in Azerbaijani: filled in with a comma and its own unit; the answer alone can be changed', async () => {
    const sugar: HealthNumberInput = { numberType: 'fasting_glucose', value: 5.6, valueSecondary: null, unit: 'mmol/L', measuredOn: '2026-11-30', inTargetRange: 'yes', source: 'manual' }
    const app = await start({ readings: [sugar], language: 'az' })
    await press(row(1, 'bloodSugar'))
    expect(screen.getByTestId('healthNumbers.add.value').props.value).toBe('5,6')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.notSure')
    await press('healthNumbers.add.back')
    await press('healthNumbers.add.back')
    // The answer is a change too.
    expect(screen.getByTestId('healthNumbers.discard')).toBeTruthy()
    await press('healthNumbers.discard.button.keep')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.save')
    expect(await app.readings.listReadings()).toEqual([expect.objectContaining({ ...sugar, inTargetRange: 'not_sure' })])
  })

  it('200% text in Azerbaijani: the boxes are stacked, no text has a fixed line count, and both buttons of the window scroll with it', async () => {
    mockFontScale = 2
    await start({ readings: [pressure('2026-11-30', 128)], language: 'az' })
    await press(row(1))
    expect(screen.queryByTestId('healthNumbers.add.slash')).toBeNull()
    const page = within(screen.getByTestId('healthNumbers.edit'))
    expect(page.getAllByText(/./).filter(({ props }) => props.numberOfLines !== undefined)).toEqual([])
    expect(page.getByTestId('healthNumbers.edit.button.delete')).toBeTruthy()
    await press('healthNumbers.edit.button.delete')
    const window = within(screen.getByTestId('healthNumbers.delete.scroll'))
    expect(window.getByTestId('healthNumbers.delete.button.keep')).toBeTruthy()
    expect(window.getByTestId('healthNumbers.delete.button.confirm')).toBeTruthy()
  })

  it('a failed save stays on the page and says so', async () => {
    const { path } = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await changeTop('124')
    mockFails.change = true
    await press('healthNumbers.add.save')
    expect(screen.getByTestId('healthNumbers.add.state.saveError')).toBeTruthy()
    mockFails.change = false
    await press('healthNumbers.add.save')
    expect(path()).toBe('/health-numbers')
    expect(labelOf(row(1))).toContain('124 over 82')
  })
})

describe('deleting a reading', () => {
  it('"Keep it" changes nothing; "Delete" removes it, updates the score and says so (35)', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await press('healthNumbers.edit.button.delete')
    expect(screen.getByText('It will be deleted from all your phones. Your score may change.')).toBeTruthy()
    await press('healthNumbers.delete.button.keep')
    expect(await app.readings.listReadings()).toHaveLength(1)
    await press('healthNumbers.edit.button.delete')
    const focus = spyFocus()
    await press('healthNumbers.delete.button.confirm')
    expect(app.path()).toBe('/health-numbers')
    expect(screen.getByText('Reading deleted.')).toBeTruthy()
    expect(screen.queryByTestId(row(1))).toBeNull()
    expect(lastFocus(focus)).toBe('healthNumbers.list.title')
    expect(app.points()).toBeNull()
    expect(await app.readings.listReadings()).toEqual([])
    expect(await app.queued()).toEqual(['health_numbers'])
  })

  it('the score falls back to the reading before it', async () => {
    const app = await start({ readings: [pressure('2026-11-20', 126), pressure('2026-11-30', 128, { inTargetRange: 'no' })] })
    expect(app.points()).toBeNull()
    await press(row(1))
    await press('healthNumbers.edit.button.delete')
    await press('healthNumbers.delete.button.confirm')
    expect(app.points()).toBeGreaterThan(0)
  })

  it('a failed delete keeps the window open and works the second time', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await press('healthNumbers.edit.button.delete')
    mockFails.remove = true
    await press('healthNumbers.delete.button.confirm')
    expect(screen.getByTestId('healthNumbers.delete.state.error')).toHaveTextContent(/Couldn't delete it/)
    mockFails.remove = false
    await press('healthNumbers.delete.button.confirm')
    expect(app.path()).toBe('/health-numbers')
    expect(await app.readings.listReadings()).toEqual([])
  })

  it('deleted on another phone while open: back to the list with "This reading was deleted." (36)', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await type('healthNumbers.add.top', '124')
    await act(async () => {
      await app.readings.deleteReading(app.ids[0] ?? '', { updatedAt: '2026-12-02T12:00:00.000Z' })
      app.readingChanges.notify()
    })
    await settle()
    expect(app.path()).toBe('/health-numbers')
    expect(screen.getByText('This reading was deleted.')).toBeTruthy()
    expect(await app.readings.listReadings()).toEqual([])
  })

  it('deleted just before "Save reading": nothing is brought back', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128)] })
    await press(row(1))
    await press('healthNumbers.add.next')
    await app.readings.deleteReading(app.ids[0] ?? '', { updatedAt: '2026-12-02T12:00:00.000Z' })
    await press('healthNumbers.add.save')
    expect(app.path()).toBe('/health-numbers')
    expect(screen.getByText('This reading was deleted.')).toBeTruthy()
    expect(await app.readings.listReadings()).toEqual([])
  })

  it('an unknown ID in a link goes to the list', async () => {
    const { path } = await start({ url: '/health-numbers/00000000-0000-4000-8000-ffffffffffff' })
    expect(path()).toBe('/health-numbers')
  })

  it('a failed read of the reading: "Try again" opens it', async () => {
    mockFails.read = true
    await start({ readings: [pressure('2026-11-30', 128)], url: '/health-numbers/$0' })
    expect(screen.getByTestId('healthNumbers.edit.state.loadError')).toBeTruthy()
    mockFails.read = false
    await press('healthNumbers.edit.tryAgain')
    expect(screen.getByTestId('healthNumbers.add.top').props.value).toBe('128')
  })
})

describe('the Health numbers page', () => {
  it('shows the value on each row and the way to all readings; without readings no link', async () => {
    const app = await start({ readings: [pressure('2026-11-30', 128), hba1c], url: '/area/healthNumbers' })
    expect(labelOf('area.detail.reading.bloodPressure')).toBe(`Blood pressure. 128 over 82 millimetres of mercury. Measured 30 November 2026. ${target}: Yes`)
    expect(labelOf('area.detail.reading.bloodSugar')).toMatch(/^Blood sugar\. HbA1c, 39 millimoles per mole\. Measured 5 October 2026\./)
    expect(screen.getByText('128/82\u00A0mmHg')).toBeTruthy()
    await press('area.detail.readings.seeAll')
    expect(app.path()).toBe('/health-numbers')
    await press(row(1))
    await press('healthNumbers.edit.button.delete')
    await press('healthNumbers.delete.button.confirm')
    await press(row(1, 'bloodSugar'))
    await press('healthNumbers.edit.button.delete')
    await press('healthNumbers.delete.button.confirm')
    await press('healthNumbers.list.back')
    expect(app.path()).toBe('/area/healthNumbers')
    expect(screen.queryByTestId('area.detail.readings.seeAll')).toBeNull()
    expect(labelOf('area.detail.reading.bloodPressure')).toBe('Blood pressure. Not added yet')
  })

  it('a reading older than 12 months shows no value', async () => {
    await start({ readings: [pressure('2025-09-14', 126)], url: '/area/healthNumbers' })
    expect(labelOf('area.detail.reading.bloodPressure')).toBe('Blood pressure. Last added September 2025. You can add a new one.')
    expect(screen.getByTestId('area.detail.readings.seeAll')).toBeTruthy()
  })
})

it.each(['az', 'ja'] as const)('%s: the list has no English label', async (language) => {
  await start({ readings: [pressure('2026-11-30', 128)], language })
  expect(labelOf(row(1))).not.toMatch(/Blood|over|November|target/)
})
