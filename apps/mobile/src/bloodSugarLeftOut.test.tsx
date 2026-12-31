import { act, fireEvent, screen } from '@testing-library/react-native'
import { createCheckInRepository, createHealthNumbersRepository, createScoreSnapshotRepository, type HealthNumberInput } from '@tothe100/platform-storage'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, StyleSheet, Text } from 'react-native'
import AreaRoute from './app/area/[pillar]/index'
import ReadingRoute from './app/health-numbers/[id]'
import AddReadingRoute from './app/health-numbers/add'
import PastReadingsRoute from './app/health-numbers/index'
import { areasNow, newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { healthNumbersToast } from './components'
import { emptyAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createPastReadingsStore } from './pastReadings'
import { openTestDatabase } from './sync/testDatabase'

// "Leave blood sugar out of my score" (docs/design/health-numbers.md 5.2 and 13, cases 27 to 28) with the app's own
// routes, stores and database. Now is Wednesday 2 December 2026.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
// The native module makes no ID here.
jest.mock('expo-crypto', () => ({ randomUUID: () => mockNewId() }))
// The test renderer has no native views, so here findNodeHandle answers with the view's test ID or its text.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string; children?: unknown } } | null) => view?.props?.testID ?? view?.props?.children ?? null },
    jest.requireActual('react-native'),
  ),
)

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>
let mockApp: App
let mockSaveFails: boolean
const mockNewId = () => newTestId()

const mockSettings = (): App['readingSettings'] => ({
  ...mockApp.readingSettings,
  saveSettings: async (...values) => (mockSaveFails ? Promise.reject(new Error('disk')) : mockApp.readingSettings.saveSettings(...values)),
})
const mockOpenStore = async () => createPastReadingsStore(mockApp.readings, { onExternalChange: mockApp.readingChanges.subscribe })
jest.mock('./onboardingServices', () => ({
  openAppPastReadingsStore: () => mockOpenStore(),
  appReadingChanges: { notify: () => mockApp.readingChanges.notify() },
  openAppSync: async () => ({
    healthNumbers: mockApp.readings,
    healthNumberSettings: mockSettings(),
    deviceId: 'device',
    request: () => undefined,
    recordEvent: async () => undefined,
  }),
}))

const today = '2026-12-02'
const yesterday = addDays(today, -1)
const areaPage = '/area/healthNumbers'
const link = { leaveOut: 'area.detail.reading.bloodSugar.leaveOut', addBack: 'area.detail.reading.bloodSugar.addBack' }
const toggle = 'healthNumbers.add.sugarLeaveOut'
const line = 'Left out of your score'
// After the icon.
const saveError = /Couldn't save that\. Try again\.$/

const pressure: HealthNumberInput = { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-11-20', inTargetRange: 'yes', source: 'manual' }
const sugar: HealthNumberInput = { numberType: 'hba1c', value: 39, valueSecondary: null, unit: 'mmol/mol', measuredOn: '2026-11-20', inTargetRange: 'yes', source: 'manual' }

const settle = async () => {
  for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const turn = async (isOn: boolean) => {
  await fireEvent(screen.getByTestId(toggle), 'valueChange', isOn)
  await settle()
}
const isThere = (testID: string) => screen.queryByTestId(testID) !== null
const rowLabel = () => String(screen.getByTestId('area.detail.reading.bloodSugar').props.accessibilityLabel).replace(/\u00A0/g, ' ')

const open = async (url: string, setup: AreasToAddSetup = {}) => {
  mockApp = await setUpAreasToAdd(setup)
  return show(url)
}
const show = async (url: string, now = areasNow) => {
  const { Providers } = mockApp
  const view = await renderRouter(
    {
      _layout: () => (
        <Providers>
          <Stack screenOptions={{ headerShown: false }} />
        </Providers>
      ),
      index: () => <Text>Home</Text>,
      'area/[pillar]/index': AreaRoute,
      'health-numbers/index': PastReadingsRoute,
      'health-numbers/[id]': ReadingRoute,
      'health-numbers/add': AddReadingRoute,
    },
    { initialUrl: url },
  )
  // The service asks the phone for the time.
  jest.setSystemTime(now)
  await settle()
  return view
}
const withReadings = (...readings: HealthNumberInput[]): Pick<AreasToAddSetup, 'seed'> => ({
  seed: async (db) => {
    for (const reading of readings) await createHealthNumbersRepository(db).insertReading(reading, { updatedAt: '2026-11-25T10:00:00.000Z', newId: newTestId })
  },
})
const leaveOutEarlier = async (on = '2026-11-26') => {
  await mockApp.readingSettings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: on }, { updatedAt: `${on}T10:00:00.000Z`, newId: newTestId })
}
const stored = () => mockApp.readingSettings.getSettings()

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockFontScale = 1
  mockSaveFails = false
})
afterEach(() => {
  healthNumbersToast.dismiss()
  jest.restoreAllMocks()
})

describe('the Health numbers page', () => {
  it('leaves blood sugar out and counts it again, in place (27a)', async () => {
    await open(areaPage, withReadings(pressure, sugar))
    const before = rowLabel()
    expect(before).toMatch(/^Blood sugar\. HbA1c, 39 millimoles per mole\. Measured 20 November 2026\./)
    expect(screen.getByText('Your score is then worked out without it.')).toBeTruthy()
    expect(isThere('area.detail.points.part.bloodSugar')).toBe(true)

    await press(link.leaveOut)
    expect(rowLabel()).toBe(`Blood sugar. ${line}`)
    expect([isThere(link.leaveOut), isThere('area.detail.readingAdd.bloodSugar'), isThere('area.detail.points.part.bloodSugar')]).toEqual([false, false, false])
    expect(isThere('area.detail.readings.seeAll')).toBe(true)
    expect(isThere('area.detail.points.part.bloodPressure')).toBe(true)
    expect(await stored()).toMatchObject({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: today })

    await press(link.addBack)
    expect(rowLabel()).toBe(before)
    expect(isThere('area.detail.points.part.bloodSugar')).toBe(true)
    expect(await stored()).toMatchObject({ bloodSugarLeftOut: false, bloodSugarLeftOutOn: null })
    expect(await mockApp.readings.listReadings()).toHaveLength(2)

    await press(link.leaveOut)
    expect(rowLabel()).toBe(`Blood sugar. ${line}`)
  })

  it('the focus goes to the link that took the place, and "Left out of your score" is read', async () => {
    await open(areaPage, withReadings(sugar))
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    focus.mockClear()
    said.mockClear()
    await press(link.leaveOut)
    expect(focus.mock.calls).toEqual([[link.addBack]])
    expect(said.mock.calls).toEqual([[line]])
    await press(link.addBack)
    expect(focus.mock.calls).toEqual([[link.addBack], [link.leaveOut]])
    expect(said).toHaveBeenCalledTimes(1)
  })

  it('another phone leaves it out: the row changes, the focus stays', async () => {
    await open(areaPage, withReadings(sugar))
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    // A choice made here first: it must not hide the other phone's.
    await press(link.leaveOut)
    await press(link.addBack)
    focus.mockClear()
    await leaveOutEarlier()
    await act(async () => mockApp.readingChanges.notify())
    await settle()
    expect(rowLabel()).toBe(`Blood sugar. ${line}`)
    expect(focus).not.toHaveBeenCalled()
  })

  it('a failed save: the row stays, with the message, until the next try', async () => {
    await open(areaPage, withReadings(sugar))
    const before = rowLabel()
    mockSaveFails = true
    await press(link.leaveOut)
    expect(rowLabel()).toBe(before)
    expect(screen.getByTestId('area.detail.state.leaveOutError')).toHaveTextContent(saveError)
    mockSaveFails = false
    await press(link.leaveOut)
    expect(isThere('area.detail.state.leaveOutError')).toBe(false)
    expect(isThere(link.addBack)).toBe(true)
  })

  it('only blood sugar in the area: it is not measured any more, and the next step is blood pressure (27a)', async () => {
    await open(areaPage, withReadings(sugar))
    expect(isThere('area.detail.levelPill')).toBe(true)
    await press(link.leaveOut)
    expect(isThere('area.detail.levelPill')).toBe(false)
    expect(isThere('area.detail.state.notAdded')).toBe(true)
    expect(screen.getByTestId('area.detail.nextStep')).toHaveTextContent(/blood pressure/i)
    expect(isThere('area.detail.readings.seeAll')).toBe(true)
    await press(link.addBack)
    expect(isThere('area.detail.levelPill')).toBe(true)
  })

  it('no blood sugar added: it can be left out all the same, and nothing asks for one', async () => {
    await open(areaPage, withReadings(pressure))
    await press(link.leaveOut)
    expect(rowLabel()).toBe(`Blood sugar. ${line}`)
    expect(isThere('area.detail.readingAdd.bloodSugar')).toBe(false)
    expect(screen.getByTestId('area.detail.nextStep')).toHaveTextContent(/cholesterol/i)
  })

  it('health information off: the name only, no link', async () => {
    mockApp = await setUpAreasToAdd({ ...withReadings(sugar), consent: false })
    await leaveOutEarlier()
    await show(areaPage)
    expect(rowLabel()).toBe('Blood sugar')
    expect([isThere(link.leaveOut), isThere(link.addBack)]).toEqual([false, false])
    expect(screen.queryByText(line)).toBeNull()
  })
})

describe('the switch on the blood sugar entry', () => {
  const entry = '/health-numbers/add?number=bloodSugar'

  it('is last on the page, acts at once and touches nothing that was typed (27)', async () => {
    await open(entry)
    await press('healthNumbers.add.type.hba1c')
    await fireEvent.changeText(screen.getByTestId('healthNumbers.add.value'), '39')
    expect(screen.getByTestId(toggle).props).toMatchObject({ value: false, accessibilityLabel: 'Leave blood sugar out of my score' })
    await turn(true)
    expect(screen.getByTestId(toggle).props.value).toBe(true)
    expect(await stored()).toMatchObject({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: today })
    expect(screen.getByTestId('healthNumbers.add.value').props.value).toBe('39')
    await turn(false)
    expect(screen.getByTestId(toggle).props.value).toBe(false)
    expect(await stored()).toMatchObject({ bloodSugarLeftOut: false, bloodSugarLeftOutOn: null })
  })

  it('two quick taps: the last one wins', async () => {
    await open(entry)
    const { onChange } = screen.getByTestId(toggle).props
    await act(async () => [true, false].forEach((value) => onChange({ nativeEvent: { value } })))
    await settle()
    expect(screen.getByTestId(toggle).props.value).toBe(false)
    expect((await stored()).bloodSugarLeftOut).toBe(false)
  })

  it('a failed save: the switch goes back, with the message', async () => {
    await open(entry)
    mockSaveFails = true
    await turn(true)
    expect(screen.getByTestId(toggle).props.value).toBe(false)
    expect(screen.getByTestId('healthNumbers.add.state.leaveOutError')).toHaveTextContent(saveError)
  })

  it('left out: it is on, and a new reading with another unit is saved without counting it again (E11)', async () => {
    mockApp = await setUpAreasToAdd({})
    await leaveOutEarlier()
    await show(entry)
    expect(screen.getByTestId(toggle).props.value).toBe(true)
    await press('healthNumbers.add.type.hba1c')
    await press('healthNumbers.add.unit.percent')
    await fireEvent.changeText(screen.getByTestId('healthNumbers.add.value'), '5.4')
    await press('healthNumbers.add.next')
    expect(isThere(toggle)).toBe(false)
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
    expect(await mockApp.readings.listReadings()).toHaveLength(1)
    expect(await stored()).toMatchObject({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-11-26', hba1cUnit: 'percent' })
  })

  it.each(['/health-numbers/add?number=bloodPressure', '/health-numbers/add?number=cholesterol', '/health-numbers/add'])('is not on %s (28)', async (url) => {
    await open(url)
    expect(isThere('healthNumbers.add')).toBe(true)
    expect(isThere(toggle)).toBe(false)
  })

  it('is not on the change page', async () => {
    mockApp = await setUpAreasToAdd(withReadings(sugar))
    const [reading] = await mockApp.readings.listReadings()
    await show(`/health-numbers/${reading?.id}`)
    expect(isThere('healthNumbers.edit')).toBe(true)
    expect(isThere(toggle)).toBe(false)
  })

  it('health information off: the page closes to Home', async () => {
    const view = await open(entry, { consent: false })
    expect(view.getPathname()).toBe('/')
    expect(isThere(toggle)).toBe(false)
  })
})

describe('all readings', () => {
  it('says it once, under the blood sugar heading; the rows stay as they are', async () => {
    mockApp = await setUpAreasToAdd(withReadings(pressure, sugar))
    await leaveOutEarlier()
    await show('/health-numbers')
    expect(screen.getAllByText(line)).toHaveLength(1)
    expect(screen.getByTestId('healthNumbers.list.sugarLeftOut')).toHaveTextContent(line)
    expect(isThere('healthNumbers.list.reading.bloodSugar.1')).toBe(true)
  })

  it('nothing while blood sugar counts', async () => {
    await open('/health-numbers', withReadings(sugar))
    expect(isThere('healthNumbers.list.sugarLeftOut')).toBe(false)
  })
})

describe('the stored scores', () => {
  const healthNumbersOn = async (day: string) => {
    const [row] = await createScoreSnapshotRepository(mockApp.db).listScoreSnapshots(day, day)
    return row ? (row.pillarFractions.healthNumbers ?? null) : 'no row'
  }
  const both = async () => [await healthNumbersOn(yesterday), await healthNumbersOn(today)]
  const kept = { storesScores: true, services: { healthAdapter: createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }) } }
  // Enough areas for a number, with and without Health numbers.
  const onboarding: AreasToAddSetup['onboarding'] = {
    alcohol: 'noOrRarely',
    profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 73 },
    tobacco: { ...emptyAnswers.tobacco, status: 'never' },
    baseline: { ...emptyAnswers.baseline, closePeople: '3-5' },
    healthConnection: 'connected',
  }
  const restart = async (now: Date) => {
    await screen.unmount()
    mockApp = await setUpAreasToAdd({ ...kept, restartOn: mockApp.db, now })
    await show(areaPage, now)
  }

  it('a past day keeps the choice of that day: out today, a new unit, and counted again tomorrow', async () => {
    await open(areaPage, {
      ...kept,
      onboarding,
      seed: async (db) => {
        for (let back = 0; back < 12; back += 1) {
          await createCheckInRepository(db).saveAnswers(addDays(today, -back), { mood: 4, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }, { updatedAt: 't', newId: newTestId })
        }
        await withReadings(sugar).seed?.(db)
      },
    })
    await settle()
    expect(await both()).toEqual([1, 1])
    await press(link.leaveOut)
    expect(await both()).toEqual([1, null])

    await mockApp.readingSettings.saveSettings({ hba1cUnit: 'percent' }, { updatedAt: areasNow.toISOString(), newId: newTestId })
    const tomorrow = new Date(2026, 11, 3, 15, 0)
    await restart(tomorrow)
    expect(rowLabel()).toBe(`Blood sugar. ${line}`)
    expect([...(await both()), await healthNumbersOn('2026-12-03')]).toEqual([1, null, null])

    await press(link.addBack)
    expect([...(await both()), await healthNumbersOn('2026-12-03')]).toEqual([1, null, 1])
    await restart(tomorrow)
    expect([...(await both()), await healthNumbersOn('2026-12-03')]).toEqual([1, null, 1])
  })
})

describe('languages and large text', () => {
  it.each([
    ['en', 'Leave blood sugar out of my score', line, 'Count it again'],
    ['az', 'Qan şəkəri balımda nəzərə alınmasın', 'Seçiminizə görə balınızda nəzərə alınmır', 'Yenidən nəzərə alınsın'],
    ['ja', '血糖値をスコアに使わない', 'スコアに使わない設定です', 'またスコアに使う'],
  ] as const)('%s at 200%%: the whole words, growing to 200%%, in rows of 48 pt or more', async (language, leaveOut, leftOut, addBack) => {
    mockFontScale = 2
    await open(areaPage, { ...withReadings(sugar), language })
    const isWhole = (text: string) => {
      const { props } = screen.getByText(text)
      return props.numberOfLines === undefined && props.maxFontSizeMultiplier === 2
    }
    expect(isWhole(leaveOut)).toBe(true)
    expect(StyleSheet.flatten(screen.getByTestId(link.leaveOut).props.style).minHeight).toBeGreaterThanOrEqual(48)
    await press(link.leaveOut)
    expect([isWhole(leftOut), isWhole(addBack)]).toEqual([true, true])
    expect(StyleSheet.flatten(screen.getByTestId(link.addBack).props.style).minHeight).toBeGreaterThanOrEqual(48)
  })
})
