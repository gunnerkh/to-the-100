import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { en } from '@tothe100/core-i18n'
import type { HealthNumberInput, HealthNumberRowSyncRecord, TargetRangeRowAnswer } from '@tothe100/platform-storage'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, BackHandler, Text } from 'react-native'
import AreaRoute from './app/area/[pillar]/index'
import ReadingRoute from './app/health-numbers/[id]'
import AddReadingRoute from './app/health-numbers/add'
import PastReadingsRoute from './app/health-numbers/index'
import { areasNow, newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { HealthNumbersToastHost, healthNumbersToast, PastReadingsScreen } from './components'
import { useCheckIn, useOnboarding } from './hooks'
import { appOpenReading } from './openReading'
import { createPastReadingsStore } from './pastReadings'
import { openTestDatabase } from './sync/testDatabase'

// Blood pressure from the health app on the screens, with the app's own routes, stores and database (docs/design/
// health-numbers.md 3, 6.1, 7.1 and 13, cases 28a to 28i). Now is Wednesday 2 December 2026, 15:00. The readings are put in
// through the repository: nothing here reads a health app.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
// The test renderer has no native views, so here findNodeHandle answers with the view's test ID.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? null },
    jest.requireActual('react-native'),
  ),
)

type BackListener = Parameters<typeof BackHandler.addEventListener>[1]
let backListeners: BackListener[] = []
const pressAndroidBack = () => void [...backListeners].reverse().some((listener) => listener({} as Parameters<BackListener>[0]) === true)

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>
let mockApp: App
let mockFails: { answer: boolean; remove: boolean; fate: boolean; read: boolean }
let mockEraseCount: number
// Set: an answer is written only when it resolves.
let mockHold: Promise<void> | null
// Runs just before a delete is written.
let mockBeforeRemove: () => Promise<void>

const mockReadings = (): App['readings'] => ({
  ...mockApp.readings,
  listImportedReadings: async () => (mockFails.read ? Promise.reject(new Error('disk')) : mockApp.readings.listImportedReadings()),
  answerImported: async (...values) => {
    await mockHold
    return mockFails.answer ? Promise.reject(new Error('disk')) : mockApp.readings.answerImported(...values)
  },
  deleteReading: async (...values) => {
    await mockBeforeRemove()
    return mockFails.remove ? Promise.reject(new Error('disk')) : mockApp.readings.deleteReading(...values)
  },
  whatBecameOf: async (...values) => (mockFails.fate ? Promise.reject(new Error('disk')) : mockApp.readings.whatBecameOf(...values)),
})
const mockOpenStore = async () => createPastReadingsStore(mockReadings(), { onExternalChange: mockApp.readingChanges.subscribe, readHealthEraseCount: async () => mockEraseCount })
jest.mock('./onboardingServices', () => ({
  openAppPastReadingsStore: () => mockOpenStore(),
  appReadingChanges: { notify: () => mockApp.readingChanges.notify() },
  openAppSync: async () => ({
    healthNumbers: mockReadings(),
    healthNumberSettings: mockApp.readingSettings,
    deviceId: 'device',
    request: () => undefined,
    recordEvent: async () => undefined,
  }),
}))

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockFontScale = 1
  mockFails = { answer: false, remove: false, fate: false, read: false }
  mockEraseCount = 0
  mockHold = null
  mockBeforeRemove = async () => undefined
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    backListeners.push(listener)
    return { remove: () => void (backListeners = backListeners.filter((entry) => entry !== listener)) }
  })
})
afterEach(() => {
  healthNumbersToast.dismiss()
  jest.restoreAllMocks()
})

const settle = async () => {
  for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const at = (day: number, hour: number, minute = 0, second = 0) => new Date(2026, 11, day, hour, minute, second)
const dayKey = (time: Date) => `${time.getFullYear()}-${String(time.getMonth() + 1).padStart(2, '0')}-${String(time.getDate()).padStart(2, '0')}`
const stamp = (updatedAt = '2026-12-02T05:00:00.000Z') => ({ updatedAt, newId: newTestId, deviceId: 'device' })

// As one import of the health app brings it.
const bringIn = async (measured: Date, [systolic, diastolic]: [number, number] = [131, 84], answer?: TargetRangeRowAnswer) => {
  const measuredAt = measured.toISOString()
  await mockApp.readings.settleImported({ readings: [{ measuredAt, measuredOn: dayKey(measured), systolic, diastolic }], from: measuredAt, to: measuredAt, isAllowed: false }, stamp())
  const saved = (await mockApp.readings.listImportedReadings()).find((reading) => reading.measuredAt === measuredAt)
  if (!saved) throw new Error('Not imported')
  if (answer) await mockApp.readings.answerImported(saved.id, answer, stamp())
  return saved.id
}
// As sync brings it from another phone: without the numbers.
const fromOtherPhone = (id: string, measured: Date, change: Partial<HealthNumberRowSyncRecord> = {}): HealthNumberRowSyncRecord => ({
  id,
  updatedAt: '2026-12-02T05:30:00.000Z',
  deleted: false,
  deviceId: 'other',
  numberType: 'blood_pressure',
  value: null,
  valueSecondary: null,
  unit: 'mmHg',
  measuredOn: dayKey(measured),
  inTargetRange: null,
  source: 'health',
  savedAt: '2026-12-02T05:30:00.000Z',
  measuredAt: measured.toISOString(),
  ...change,
})
const goneRow = (id: string, measuredAt: string | null): HealthNumberRowSyncRecord => ({
  ...fromOtherPhone(id, at(1, 1)),
  deleted: true,
  numberType: null,
  unit: null,
  measuredOn: null,
  source: null,
  savedAt: null,
  measuredAt,
})
const pull = async (...records: HealthNumberRowSyncRecord[]) => {
  await mockApp.readings.putSyncRecords(records)
  await act(async () => mockApp.readingChanges.notify())
  await settle()
}
const otherId = '00000000-0000-4000-8000-0000000000aa'

const typed = (measuredOn: string, change: Partial<HealthNumberInput> = {}): HealthNumberInput => ({ numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn, inTargetRange: 'yes', source: 'manual', ...change })
const addTyped = (measuredOn: string, change: Partial<HealthNumberInput> = {}) => mockApp.readings.insertReading(typed(measuredOn, change), stamp(new Date(`${measuredOn}T09:00:00`).toISOString()))

type Setup = { fill?: () => Promise<string | void>; url?: string; language?: 'en' | 'az' | 'ja'; isImportOn?: boolean }

// `fill` puts the readings in and can return the ID that stands for `$0` in the link.
const start = async ({ fill, url = '/health-numbers', language, isImportOn }: Setup = {}) => {
  mockApp = await setUpAreasToAdd({ language })
  const id = (await fill?.()) ?? ''
  const seen: { score?: ReturnType<typeof useCheckIn>['score']; onboarding?: ReturnType<typeof useOnboarding> } = {}
  const Probe = () => {
    seen.score = useCheckIn().score
    seen.onboarding = useOnboarding()
    return null
  }
  const app = mockApp
  const none = () => undefined
  const view = await renderRouter(
    {
      _layout: () => (
        <app.Providers>
          <Stack screenOptions={{ headerShown: false }} />
          <HealthNumbersToastHost />
          <Probe />
        </app.Providers>
      ),
      index: () => <Text>Home</Text>,
      'area/[pillar]/index': AreaRoute,
      'health-numbers/index': isImportOn ? () => <PastReadingsScreen openStore={mockOpenStore} isImportOn onAdd={none} onOpen={none} onBack={none} onHome={none} /> : PastReadingsRoute,
      'health-numbers/[id]': ReadingRoute,
      'health-numbers/add': AddReadingRoute,
    },
    { initialUrl: url.replace('$0', id) },
  )
  await settle()
  const points = () => {
    const pillar = seen.score?.status === 'ready' ? seen.score.result.pillars.find((entry) => entry.id === 'healthNumbers') : undefined
    return pillar?.components.find((part) => part.id === 'bloodPressure')?.earned ?? null
  }
  return { id, seen, points, path: () => view.getPathname() }
}

const plain = (text: string) => text.replace(/\u00A0/g, ' ')
const labelOf = (testID: string) => plain(String(screen.getByTestId(testID).props.accessibilityLabel))
const row = (position: number) => `healthNumbers.list.reading.bloodPressure.${position}`
const answers = async () => (await mockApp.readings.listImportedReadings()).map(({ inTargetRange }) => inTargetRange)
const noToast = () => expect(screen.queryByTestId('home.toast.healthNumbers')).toBeNull()
const spyFocus = () => {
  const spy = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  spy.mockClear()
  return spy
}

const target = 'In the target range your doctor gave you'
const source = 'From another health app'
const notAnswered = "Not answered yet, so it doesn't count in your score."
const elsewhere = "The numbers aren't on this phone. They're kept only on the phone that read them."
const gone = 'This reading was deleted.'

describe('the list', () => {
  it('rows from the health app stand between the typed ones by their time, each with its lines (28a)', async () => {
    await start({
      fill: async () => {
        await addTyped('2026-11-30')
        await bringIn(at(1, 7, 55), [127, 81], 'yes')
        await bringIn(at(2, 8, 40))
        await addTyped('2026-11-20', { value: 126 })
      },
    })
    expect(labelOf(row(1))).toBe(`Blood pressure, 131 over 84 millimetres of mercury. 2 December 2026, 08:40. ${source}. ${notAnswered}`)
    expect(labelOf(row(2))).toBe(`Blood pressure, 127 over 81 millimetres of mercury. 1 December 2026, 07:55. ${source}. ${target}: Yes`)
    expect(labelOf(row(3))).toContain('30 November 2026')
    expect(labelOf(row(4))).toContain('20 November 2026')
    noToast()
  })

  it('without the numbers: the name instead, and where they are (28c)', async () => {
    await start({ fill: async () => mockApp.readings.putSyncRecords([fromOtherPhone(otherId, at(2, 8, 40), { inTargetRange: 'no' })]) })
    expect(labelOf(row(1))).toBe(`Blood pressure. 2 December 2026, 08:40. ${source}. ${target}: No. ${elsewhere}`)
    expect(within(screen.getByTestId(row(1))).getByText('Blood pressure')).toBeTruthy()
    expect(screen.queryByText(/—/)).toBeNull()
  })

  it.each([
    ['nothing from the health app', undefined, false, en.healthNumbers.list.helper],
    ['one from the health app', async () => void (await bringIn(at(2, 8, 40))), false, en.healthNumbers.list.helperHealthApp],
    ['switched on, with an empty list', undefined, true, en.healthNumbers.list.helperHealthApp],
  ])('the line under the list: %s', async (_name, fill, isImportOn, line) => {
    await start({ fill, isImportOn })
    expect(screen.getByTestId('healthNumbers.list.label.helper')).toHaveTextContent(line)
  })

  it.each(['az', 'ja'] as const)('%s: no English in the rows, and the date in its own form', async (language) => {
    await start({ language, fill: async () => void (await bringIn(at(2, 8, 40))) })
    expect(labelOf(row(1))).toContain(language === 'ja' ? '2026年12月2日 8:40' : '2 dekabr 2026, 08:40')
    expect(labelOf(row(1))).not.toMatch(/From|Not answered|over/)
  })
})

describe('the page of one reading', () => {
  it.each([
    ['yes', 'yes', 4],
    ['no', 'no', null],
    ['notSure', 'not_sure', null],
  ] as const)('"%s": nothing chosen first, then the same toast, and it decides from now on (28b)', async (button, stored, earned) => {
    const app = await start({
      fill: async () => {
        await addTyped('2026-11-30')
        await bringIn(at(2, 8, 40))
      },
    })
    expect(app.points()).toBe(4)
    await press(row(1))
    expect(screen.getByTestId('healthNumbers.imported.title')).toHaveTextContent('Blood pressure')
    for (const option of ['yes', 'no', 'notSure']) expect(screen.getByTestId(`healthNumbers.imported.${option}`)).not.toBeSelected()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByTestId('healthNumbers.imported.state.needAnswer', { includeHiddenElements: true })).toHaveTextContent('Choose an answer to save.')
    await press(`healthNumbers.imported.${button}`)
    await press('healthNumbers.imported.save')
    expect(app.path()).toBe('/health-numbers')
    expect(screen.getByText('Reading saved.')).toBeTruthy()
    expect(await answers()).toEqual([stored])
    expect(app.points()).toBe(earned)
  })

  it('the same page at every number: three lines on the day itself, no urgent line later (28b1)', async () => {
    const texts = async (measured: Date, numbers: [number, number]) => {
      await start({ fill: () => bringIn(measured, numbers), url: '/health-numbers/$0' })
      const shown = (['urgent', 'notChecked', 'doctor'] as const).map((line) => screen.queryByTestId(`healthNumbers.imported.line.${line}`))
      const page = JSON.stringify(screen.toJSON()).replace(new RegExp(`${numbers[0]}(/| over )${numbers[1]}`, 'g'), '#')
      expect(screen.queryByTestId('healthNumbers.check.confirm.button.call')).toBeNull()
      await screen.unmount()
      return { page, lines: shown.map((line) => (line ? String(line.props.children) : null)) }
    }
    const usual = await texts(at(2, 8, 40), [131, 84])
    const high = await texts(at(2, 8, 40), [190, 120])
    const low = await texts(at(2, 8, 40), [82, 51])
    expect(usual.lines).toEqual(['If you feel unwell now, call 999.', "The app doesn't check these numbers or warn you about them.", 'If you have questions about this reading, talk to your doctor.'])
    expect(high.page).toBe(usual.page)
    expect(low.page).toBe(usual.page)
    const yesterday = await texts(at(1, 23, 50), [131, 84])
    expect(yesterday.lines).toEqual([null, ...usual.lines.slice(1)])
  })

  it('no window at a very high number: Save closes the page', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40), [230, 130]) })
    await press(row(1))
    await press('healthNumbers.imported.yes')
    await press('healthNumbers.imported.save')
    expect(screen.queryByTestId('healthNumbers.check.confirm')).toBeNull()
    expect(path()).toBe('/health-numbers')
  })

  it('the lines stand before the question, and the number is read out in words', async () => {
    await start({ fill: () => bringIn(at(2, 8, 40)), url: '/health-numbers/$0' })
    expect(labelOf('healthNumbers.imported.reading')).toBe(`131 over 84 millimetres of mercury. 2 December 2026, 08:40. ${source}`)
    const page = JSON.stringify(screen.toJSON())
    const order = ['imported.title', 'imported.reading', 'line.urgent', 'line.notChecked', 'line.doctor', 'imported.yes', 'imported.save', 'button.delete'].map((part) => page.indexOf(part))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(Math.min(...order)).toBeGreaterThan(-1)
  })

  it('without the numbers: no lines, no question, no Save; Delete works (28c)', async () => {
    const { path } = await start({ fill: async () => void (await mockApp.readings.putSyncRecords([fromOtherPhone(otherId, at(2, 8, 40))])) })
    await press(row(1))
    expect(screen.getByTestId('healthNumbers.imported.numbersElsewhere')).toHaveTextContent(elsewhere)
    expect(labelOf('healthNumbers.imported.reading')).toBe(`2 December 2026, 08:40. ${source}. ${notAnswered}`)
    for (const part of ['line.urgent', 'line.notChecked', 'line.doctor', 'yes', 'save', 'state.needAnswer']) expect(screen.queryByTestId(`healthNumbers.imported.${part}`)).toBeNull()
    await press('healthNumbers.imported.button.delete')
    await press('healthNumbers.delete.button.confirm')
    expect(path()).toBe('/health-numbers')
    expect(await answers()).toEqual([])
  })

  it('an answered one opens with its answer; the same answer again writes nothing and says the same', async () => {
    await start({ fill: () => bringIn(at(2, 8, 40), [131, 84], 'no') })
    await mockApp.db.run('DELETE FROM sync_outbox')
    await press(row(1))
    expect(screen.getByTestId('healthNumbers.imported.no')).toBeSelected()
    await press('healthNumbers.imported.save')
    expect(screen.getByText('Reading saved.')).toBeTruthy()
    expect(await mockApp.queued()).toEqual([])
  })

  it('Back asks only after a new answer', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40)) })
    await press(row(1))
    await press('healthNumbers.imported.back')
    expect(path()).toBe('/health-numbers')
    await press(row(1))
    await press('healthNumbers.imported.yes')
    await act(async () => pressAndroidBack())
    await settle()
    expect(screen.getByText('Discard your changes?')).toBeTruthy()
    await press('healthNumbers.discard.button.keep')
    expect(screen.getByTestId('healthNumbers.imported.yes')).toBeSelected()
    await press('healthNumbers.imported.back')
    await press('healthNumbers.discard.button.confirm')
    expect(path()).toBe('/health-numbers')
    expect(await answers()).toEqual([null])
  })

  it('while the answer is being saved, Back and Delete do nothing: it is saved, and nothing asks to discard it', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40)) })
    await press(row(1))
    await press('healthNumbers.imported.yes')
    let finish: () => void = () => undefined
    mockHold = new Promise((resolve) => (finish = resolve))
    await press('healthNumbers.imported.save')
    await press('healthNumbers.imported.back')
    await act(async () => pressAndroidBack())
    await press('healthNumbers.imported.button.delete')
    expect(screen.queryByTestId('healthNumbers.discard')).toBeNull()
    expect(screen.queryByTestId('healthNumbers.delete')).toBeNull()
    expect(path()).toMatch(/^\/health-numbers\//)
    await act(async () => finish())
    await settle()
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText('Reading saved.')).toBeTruthy()
    expect(await answers()).toEqual(['yes'])
  })

  it('another answer tapped while the first is being saved does nothing; after a failed save it can be changed (RF-284)', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40)) })
    await press(row(1))
    await press('healthNumbers.imported.yes')
    let finish: () => void = () => undefined
    mockHold = new Promise((resolve) => (finish = resolve))
    mockFails.answer = true
    await press('healthNumbers.imported.save')
    await press('healthNumbers.imported.no')
    expect(screen.getByTestId('healthNumbers.imported.yes')).toBeSelected()
    expect(screen.getByTestId('healthNumbers.imported.no')).not.toBeSelected()
    await act(async () => finish())
    await settle()
    expect(screen.getByTestId('healthNumbers.imported.state.saveError')).toBeTruthy()
    mockHold = null
    mockFails.answer = false
    await press('healthNumbers.imported.no')
    expect(screen.getByTestId('healthNumbers.imported.no')).toBeSelected()
    await press('healthNumbers.imported.save')
    expect(path()).toBe('/health-numbers')
    expect(await answers()).toEqual(['no'])
  })

  it('a failed save stays on the page and says so; the next one works', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40)) })
    await press(row(1))
    await press('healthNumbers.imported.yes')
    mockFails.answer = true
    await press('healthNumbers.imported.save')
    expect(screen.getByTestId('healthNumbers.imported.state.saveError')).toHaveTextContent("Couldn't save that. Try again.")
    mockFails.answer = false
    await press('healthNumbers.imported.save')
    expect(path()).toBe('/health-numbers')
    expect(await answers()).toEqual(['yes'])
  })

  it('Delete has its own text; a failed one keeps the window; it is not brought in again (28d)', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40)) })
    await press(row(1))
    await press('healthNumbers.imported.button.delete')
    expect(screen.getByText(en.healthNumbers.delete.bodyHealthApp)).toBeTruthy()
    await press('healthNumbers.delete.button.keep')
    expect(await answers()).toEqual([null])
    await press('healthNumbers.imported.button.delete')
    mockFails.remove = true
    await press('healthNumbers.delete.button.confirm')
    expect(screen.getByTestId('healthNumbers.delete.state.error')).toBeTruthy()
    mockFails.remove = false
    await press('healthNumbers.delete.button.confirm')
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText('Reading deleted.')).toBeTruthy()
    await expect(bringIn(at(2, 8, 40))).rejects.toThrow('Not imported')
  })

  it.each(['en', 'az', 'ja'] as const)('%s at 200%%: the delete window scrolls with both buttons inside, and no line is cut', async (language) => {
    mockFontScale = 2
    await start({ language, fill: () => bringIn(at(2, 8, 40)), url: '/health-numbers/$0' })
    expect(screen.queryAllByText(/.+/).filter((text) => text.props.numberOfLines !== undefined)).toEqual([])
    await press('healthNumbers.imported.button.delete')
    const scroll = within(screen.getByTestId('healthNumbers.delete.scroll'))
    expect(scroll.getByTestId('healthNumbers.delete.button.keep')).toBeTruthy()
    expect(scroll.getByTestId('healthNumbers.delete.button.confirm')).toBeTruthy()
  })
})

describe('the reading goes while its page is open', () => {
  const openWithYes = async () => {
    const app = await start({ fill: () => bringIn(at(2, 8, 40)) })
    const [reading] = await mockApp.readings.listImportedReadings()
    await press(row(1))
    await press('healthNumbers.imported.yes')
    return { ...app, open: reading?.id ?? '' }
  }

  it.each([
    ['with the page open', undefined],
    ['with the delete window open', 'healthNumbers.imported.button.delete'],
    ['with "Discard your changes?" open', 'healthNumbers.imported.back'],
  ])('replaced from another phone, %s: closed without a word, the answer is kept nowhere, focus on the new one (28f)', async (_name, button) => {
    const { path, open } = await openWithYes()
    if (button) await press(button)
    const focus = spyFocus()
    await pull(goneRow(open, null), fromOtherPhone(otherId, at(2, 9, 30)))
    expect(path()).toBe('/health-numbers')
    noToast()
    expect(screen.queryByTestId('healthNumbers.delete')).toBeNull()
    expect(screen.queryByTestId('healthNumbers.discard')).toBeNull()
    expect(labelOf(row(1))).toContain('09:30')
    expect(labelOf(row(1))).toContain(notAnswered)
    expect(screen.queryByTestId(row(2))).toBeNull()
    expect(await answers()).toEqual([null])
    expect(focus.mock.calls.at(-1)?.[0]).toBe(row(1))
  })

  it('the same reading saved by both phones: closed without a word, and the other row stays (28h)', async () => {
    const { path, open } = await openWithYes()
    await pull(goneRow(open, null), fromOtherPhone(otherId, at(2, 8, 40, 20)))
    expect(path()).toBe('/health-numbers')
    noToast()
    expect((await mockApp.readings.listImportedReadings()).map(({ id }) => id)).toEqual([otherId])
  })

  it('deleted on another phone: "This reading was deleted." (28g)', async () => {
    const { path, open } = await openWithYes()
    await pull(goneRow(open, at(2, 8, 40).toISOString()))
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText(gone)).toBeTruthy()
  })

  it('an answered one that goes while a newer one comes was deleted, not replaced', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40), [131, 84], 'yes') })
    const [reading] = await mockApp.readings.listImportedReadings()
    await press(row(1))
    await pull(goneRow(reading?.id ?? '', null), fromOtherPhone(otherId, at(2, 9, 30)))
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText(gone)).toBeTruthy()
  })

  it.each([
    ['Save', ['healthNumbers.imported.save']],
    ['Delete', ['healthNumbers.imported.button.delete', 'healthNumbers.delete.button.confirm']],
  ])('replaced just before %s is tapped: neither "saved" nor "deleted", no error line (28i)', async (_name, buttons) => {
    const { path, open } = await openWithYes()
    for (const button of buttons.slice(0, -1)) await press(button)
    // The page hasn't heard of it yet.
    await mockApp.readings.putSyncRecords([goneRow(open, null), fromOtherPhone(otherId, at(2, 9, 30))])
    await press(buttons.at(-1) ?? '')
    expect(path()).toBe('/health-numbers')
    noToast()
    expect(await answers()).toEqual([null])
  })

  it('replaced while the delete is on its way: nothing says "deleted", and the new one stays', async () => {
    const { path, open } = await openWithYes()
    mockBeforeRemove = () => mockApp.readings.putSyncRecords([goneRow(open, null), fromOtherPhone(otherId, at(2, 9, 30))])
    await press('healthNumbers.imported.button.delete')
    await press('healthNumbers.delete.button.confirm')
    expect(path()).toBe('/health-numbers')
    noToast()
    expect((await mockApp.readings.listImportedReadings()).map(({ id }) => id)).toEqual([otherId])
  })

  it('all health information deleted while the delete is on its way: Home, without a word', async () => {
    const { path } = await openWithYes()
    mockBeforeRemove = async () => {
      await mockApp.db.run('DELETE FROM health_numbers')
      mockEraseCount = 1
    }
    await press('healthNumbers.imported.button.delete')
    await press('healthNumbers.delete.button.confirm')
    expect(path()).toBe('/')
    noToast()
  })

  it('"Keep it" while it is being deleted does nothing, so a failure shows in the open window', async () => {
    const { path } = await openWithYes()
    let fail: () => void = () => undefined
    mockBeforeRemove = () => new Promise((_resolve, reject) => (fail = () => reject(new Error('disk'))))
    await press('healthNumbers.imported.button.delete')
    await press('healthNumbers.delete.button.confirm')
    await press('healthNumbers.delete.button.keep')
    await fireEvent(screen.getByTestId('healthNumbers.delete'), 'requestClose')
    expect(screen.getByTestId('healthNumbers.delete')).toBeTruthy()
    await act(async () => fail())
    await settle()
    expect(screen.getByTestId('healthNumbers.delete.state.error')).toBeTruthy()
    await press('healthNumbers.delete.button.keep')
    expect(screen.queryByTestId('healthNumbers.delete')).toBeNull()
    expect(path()).toMatch(/^\/health-numbers\//)
  })

  it('deleted just before Save is tapped: "This reading was deleted."', async () => {
    const { path, open } = await openWithYes()
    await mockApp.readings.putSyncRecords([goneRow(open, at(2, 8, 40).toISOString())])
    await press('healthNumbers.imported.save')
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText(gone)).toBeTruthy()
  })

  it('deleted just before Save is tapped with the same answer: "This reading was deleted.", not "saved"', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40), [131, 84], 'yes') })
    const [reading] = await mockApp.readings.listImportedReadings()
    await press(row(1))
    await mockApp.readings.putSyncRecords([goneRow(reading?.id ?? '', at(2, 8, 40).toISOString())])
    await press('healthNumbers.imported.save')
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText(gone)).toBeTruthy()
    expect(screen.queryByText('Reading saved.')).toBeNull()
  })

  it('health information deleted on another phone, and this one is still saved: Delete deletes it', async () => {
    const { path } = await start({ fill: () => bringIn(at(2, 8, 40)) })
    await press(row(1))
    mockEraseCount = 1
    await act(async () => mockApp.readingChanges.notify())
    await settle()
    await press('healthNumbers.imported.button.delete')
    await press('healthNumbers.delete.button.confirm')
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText('Reading deleted.')).toBeTruthy()
    expect(await answers()).toEqual([])
  })

  it('when it cannot be read what became of it: closed without a word', async () => {
    const { path, open } = await openWithYes()
    mockFails.fate = true
    await pull(goneRow(open, null))
    expect(path()).toBe('/health-numbers')
    noToast()
  })

  it('all health information deleted: Home, without a word (28g)', async () => {
    const { path } = await openWithYes()
    await mockApp.db.run('DELETE FROM health_numbers')
    mockEraseCount = 1
    await act(async () => mockApp.readingChanges.notify())
    await settle()
    expect(path()).toBe('/')
    noToast()
  })

  it('all health information deleted just before Save is tapped: Home, and nothing is written', async () => {
    const { path } = await openWithYes()
    await mockApp.db.run('DELETE FROM health_numbers')
    await mockApp.db.run('DELETE FROM sync_outbox')
    mockEraseCount = 1
    await press('healthNumbers.imported.save')
    expect(path()).toBe('/')
    noToast()
    expect(await mockApp.queued()).toEqual([])
  })

  it('the health agreement turned off: Home, without a word (28g)', async () => {
    const { path, seen } = await openWithYes()
    await press('healthNumbers.imported.button.delete')
    await act(async () => void (await seen.onboarding?.recordHealthConsent(false, 'en')))
    await settle()
    expect(path()).toBe('/')
    expect(screen.queryByTestId('healthNumbers.delete')).toBeNull()
    noToast()
  })

  it('an answer from another phone shows here; one chosen here stays', async () => {
    await start({ fill: () => bringIn(at(2, 8, 40)) })
    const [reading] = await mockApp.readings.listImportedReadings()
    const id = reading?.id ?? ''
    await press(row(1))
    await pull(fromOtherPhone(id, at(2, 8, 40), { inTargetRange: 'no', updatedAt: '2026-12-02T06:00:00.000Z' }))
    expect(screen.getByTestId('healthNumbers.imported.no')).toBeSelected()
    await press('healthNumbers.imported.yes')
    await pull(fromOtherPhone(id, at(2, 8, 40), { inTargetRange: 'not_sure', updatedAt: '2026-12-02T06:01:00.000Z' }))
    expect(screen.getByTestId('healthNumbers.imported.yes')).toBeSelected()
  })
})

describe('the open page, for the import of step E (28e)', () => {
  it('is known while an unanswered one is open, and says when it closes', async () => {
    const closed = jest.fn()
    const unsubscribe = appOpenReading.onClosed(closed)
    await start({ fill: () => bringIn(at(2, 8, 40)) })
    const [reading] = await mockApp.readings.listImportedReadings()
    expect(appOpenReading.current()).toBeUndefined()
    await press(row(1))
    expect(appOpenReading.current()).toBe(reading?.id)
    expect(closed).not.toHaveBeenCalled()
    await press('healthNumbers.imported.back')
    expect(appOpenReading.current()).toBeUndefined()
    expect(closed).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('an answered one, or one without its numbers, holds nothing back', async () => {
    await start({ fill: () => bringIn(at(2, 8, 40), [131, 84], 'yes') })
    await press(row(1))
    expect(appOpenReading.current()).toBeUndefined()
    await screen.unmount()
    await start({ fill: async () => void (await mockApp.readings.putSyncRecords([fromOtherPhone(otherId, at(2, 8, 40))])) })
    await press(row(1))
    expect(appOpenReading.current()).toBeUndefined()
  })
})

describe('the Health numbers page', () => {
  const url = '/area/healthNumbers'
  const reading = 'area.detail.reading.bloodPressure'

  it('the typed "Yes" still counts, and the new one waits under it with the question as a link (28a)', async () => {
    const app = await start({
      url,
      fill: async () => {
        await addTyped('2026-11-30')
        await bringIn(at(2, 8, 40))
      },
    })
    expect(app.points()).toBe(4)
    expect(labelOf(reading)).toBe(`Blood pressure. 128 over 82 millimetres of mercury. Measured 30 November 2026. ${target}: Yes`)
    expect(labelOf(`${reading}.unanswered`)).toBe(`131 over 84 millimetres of mercury. Measured 2 December 2026, 08:40. ${source}. ${notAnswered}`)
    expect(screen.queryByTestId(`${reading}.target`)).toBeNull()
    noToast()
    const focus = spyFocus()
    await press(`${reading}.answer`)
    expect(app.path()).toMatch(/^\/health-numbers\//)
    await press('healthNumbers.imported.yes')
    await press('healthNumbers.imported.save')
    expect(app.path()).toBe(url)
    expect(labelOf(reading)).toBe(`Blood pressure. 131 over 84 millimetres of mercury. Measured 2 December 2026, 08:40. ${source}`)
    expect(screen.queryByTestId(`${reading}.unanswered`)).toBeNull()
    // The link is gone with the answer.
    expect(focus.mock.calls.at(-1)?.[0]).toBe(reading)
  })

  it('an answered one: its target line opens its own page (28b2)', async () => {
    const { path } = await start({ url, fill: () => bringIn(at(2, 8, 40), [131, 84], 'not_sure') })
    expect(plain(screen.getByTestId(`${reading}.target`).props.accessibilityLabel ?? '')).toBe('')
    expect(screen.getByTestId(`${reading}.target`)).toHaveTextContent(`${target}: Not sure`)
    expect(screen.getByText('Ask your doctor what your target is.')).toBeTruthy()
    const focus = spyFocus()
    await press(`${reading}.target`)
    expect(path()).toMatch(/^\/health-numbers\//)
    expect(screen.getByTestId('healthNumbers.imported.notSure')).toBeSelected()
    await press('healthNumbers.imported.back')
    expect(focus.mock.calls.at(-1)?.[0]).toBe(`${reading}.target`)
  })

  it('back and open again at once, then stay longer: the focus still returns to the link', async () => {
    await start({ url, fill: () => bringIn(at(2, 8, 40)) })
    await press(`${reading}.answer`)
    await press('healthNumbers.imported.back')
    await press(`${reading}.answer`)
    await act(async () => void (await jest.advanceTimersByTimeAsync(3000)))
    const focus = spyFocus()
    await press('healthNumbers.imported.back')
    expect(focus.mock.calls.at(-1)?.[0]).toBe(`${reading}.answer`)
  })

  it('without the numbers: where they are instead of the value, and no question (28c)', async () => {
    await start({
      url,
      fill: async () => mockApp.readings.putSyncRecords([fromOtherPhone(otherId, at(1, 7, 55), { inTargetRange: 'yes' }), fromOtherPhone('00000000-0000-4000-8000-0000000000bb', at(2, 8, 40))]),
    })
    expect(labelOf(reading)).toBe(`Blood pressure. ${elsewhere} Measured 1 December 2026, 07:55. ${source}`)
    expect(labelOf(`${reading}.unanswered`)).toContain(elsewhere)
    expect(screen.queryByTestId(`${reading}.answer`)).toBeNull()
  })

  it('alone: no "Not added yet", and the card says it is saved, never that a reading is missing', async () => {
    const app = await start({ url, fill: () => bringIn(at(2, 8, 40)) })
    expect(app.points()).toBeNull()
    expect(labelOf(reading)).toBe('Blood pressure')
    expect(labelOf(`${reading}.unanswered`)).toContain(notAnswered)
    expect(screen.getByText("Your reading is saved. It doesn't count in your score right now.")).toBeTruthy()
    expect(screen.queryByTestId('area.detail.nextStep.addReading')).toBeNull()
  })

  it('beside another number that counts, the card asks for the next one, not for blood pressure', async () => {
    await start({
      url,
      fill: async () => {
        await addTyped('2026-11-30', { numberType: 'hba1c', value: 39, valueSecondary: null, unit: 'mmol/mol' })
        await bringIn(at(2, 8, 40))
      },
    })
    expect(screen.getByText(/^Add your cholesterol from a recent test/)).toBeTruthy()
  })

  it('the last answered one older than 12 months: when it was added, then the new one', async () => {
    await start({
      url,
      fill: async () => {
        await addTyped('2025-06-14')
        await bringIn(at(2, 8, 40))
      },
    })
    expect(labelOf(reading)).toBe('Blood pressure. Last added June 2025. You can add a new one.')
    expect(labelOf(`${reading}.unanswered`)).toContain('2 December 2026, 08:40')
  })

  it('while the values cannot be read: the lines without a value, and no claim about another phone', async () => {
    mockFails.read = true
    await start({ url, fill: () => bringIn(at(2, 8, 40)).catch(() => undefined) })
    const label = labelOf(`${reading}.unanswered`)
    expect(label).toBe(`Measured 2 December 2026, 08:40. ${source}. ${notAnswered}`)
    expect(screen.queryByTestId(`${reading}.answer`)).toBeNull()
  })

  it('replaced while its page is open: back here, with the focus on the new one', async () => {
    const { path } = await start({ url, fill: () => bringIn(at(2, 8, 40)) })
    const [open] = await mockApp.readings.listImportedReadings()
    await press(`${reading}.answer`)
    const focus = spyFocus()
    await pull(goneRow(open?.id ?? '', null), fromOtherPhone(otherId, at(2, 9, 30)))
    expect(path()).toBe(url)
    noToast()
    expect(labelOf(`${reading}.unanswered`)).toContain('09:30')
    expect(focus.mock.calls.at(-1)?.[0]).toBe(`${reading}.unanswered`)
  })
})

it('today in the tests is the day of the readings', () => {
  expect(dayKey(areasNow)).toBe('2026-12-02')
})
