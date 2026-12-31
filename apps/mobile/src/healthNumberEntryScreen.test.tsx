import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState, Keyboard, TextInput, type AppStateStatus } from 'react-native'
import type { HealthNumberType } from '@tothe100/core-health-numbers'
import { defaultHealthNumberSettings, type HealthNumberInput, type HealthNumberSettingsChange } from '@tothe100/platform-storage'
import type { HealthNumberId } from './areaDetail'
import { setUpCheckIn } from './checkInTestHarness'
import { HealthNumberEntryScreen, healthNumbersToast, type HealthNumberEntryServices } from './components'
import { useOnboarding } from './hooks'
import type * as WindowTestHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createWatchedAppModal())

// Number pad entry (docs/design/health-numbers.md 4, 5; F7 test plan NF-03 to NF-11; design 13 cases 6, 11-19, 25).
// The harness clock is Monday 30 November 2026, 15:00, so "today" is 2026-11-30.

// Text size: 1 is default; 1.5 and up stacks the blood pressure boxes (design 4.4).
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

type FakeServices = HealthNumberEntryServices & {
  saved: HealthNumberInput[]
  units: HealthNumberSettingsChange[]
  dialled: string[]
  failNextSave: boolean
}

const createFakeServices = (lastTypes: Partial<Record<HealthNumberId, HealthNumberType>> = {}): FakeServices => {
  const fake: FakeServices = {
    saved: [],
    units: [],
    dialled: [],
    failNextSave: false,
    loadPreferences: async () => ({ settings: defaultHealthNumberSettings, lastTypes }),
    saveReading: async (reading) => {
      if (fake.failNextSave) {
        fake.failNextSave = false
        throw new Error('write failed')
      }
      fake.saved.push(reading)
    },
    changeReading: async () => true,
    answerImported: async () => true,
    deleteReading: async () => undefined,
    rememberUnit: async (change) => {
      fake.units.push(change)
    },
    leaveOutBloodSugar: async () => undefined,
    openDialler: async (phoneNumber) => {
      fake.dialled.push(phoneNumber)
    },
  }
  return fake
}

type Options = { number?: HealthNumberId | null; region?: string; consent?: boolean; lastTypes?: Partial<Record<HealthNumberId, HealthNumberType>>; readFirst?: () => Promise<number>; completedAt?: string | null; now?: () => Date }

let account: ReturnType<typeof useOnboarding>
const AccountProbe = () => {
  account = useOnboarding()
  return null
}

const renderEntry = async ({ number = 'bloodPressure', region = 'AZ', consent = true, lastTypes, readFirst, completedAt, now }: Options = {}) => {
  const services = createFakeServices(lastTypes)
  const onClose = jest.fn()
  const onHome = jest.fn()
  const harness = setUpCheckIn({ consent, services: { region, ...(now ? { now } : {}) }, readHealthEraseCount: readFirst, completedAt })
  await render(
    <harness.Providers>
      <HealthNumberEntryScreen number={number} services={services} onClose={onClose} onHome={onHome} />
      <AccountProbe />
    </harness.Providers>,
  )
  return { services, onClose, onHome }
}

const isDisabled = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.disabled === true
const isSelected = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.selected === true
const type = async (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text)
const press = async (testID: string) => fireEvent.press(screen.getByTestId(testID))
// The iOS toolbar ("Next field", "Done") is shown by the keyboard, outside the field, so the in-field holder's
// pointerEvents="none" (RF-106) never applies to it on a phone. The test tree still nests it there, so press it through
// the button's own click handler instead of fireEvent.press, which would honour the holder.
const pressKeyboardToolbar = async (testID: string) =>
  act(() => {
    screen.getByTestId(testID).props.onClick({ nativeEvent: {}, stopPropagation: () => undefined, preventDefault: () => undefined, isDefaultPrevented: () => false })
  })
// The reason line is hidden from the screen reader: it is read as the button's hint (SR-01), not as a stray element.
const needField = () => screen.getByTestId('healthNumbers.add.state.needField', { includeHiddenElements: true })

const fillBp = async (top: string, bottom: string) => {
  await screen.findByTestId('healthNumbers.add.top')
  await type('healthNumbers.add.top', top)
  await type('healthNumbers.add.bottom', bottom)
}

// No toast host is mounted here, so clearing the shared toast needs no act().
afterEach(() => {
  healthNumbersToast.dismiss()
  mockFontScale = 1
  jest.restoreAllMocks()
})

describe('the reason line under "Next" (design 4.3; NF-03 to NF-07, NF-10)', () => {
  it('BP, both boxes empty: Next disabled, "Fill in the top number to continue." read with it, not as a blocked message (NF-03)', async () => {
    await renderEntry()
    await screen.findByTestId('healthNumbers.add.top')
    expect(screen.getByTestId('healthNumbers.add.title')).toHaveTextContent('Blood pressure')
    expect(screen.getByTestId('healthNumbers.add.step')).toHaveTextContent('1 of 2')
    expect(isDisabled('healthNumbers.add.next')).toBe(true)
    expect(needField()).toHaveTextContent('Fill in the top number to continue.')
    expect(screen.getByTestId('healthNumbers.add.next').props.accessibilityHint).toBe('Fill in the top number to continue.')
    expect(screen.queryByTestId('healthNumbers.add.state.blocked')).toBeNull()
  })

  it('top filled: the bottom sentence; bottom only: the top sentence (NF-04, NF-05)', async () => {
    await renderEntry()
    await fillBp('128', '')
    expect(needField()).toHaveTextContent('Fill in the bottom number to continue.')
    await type('healthNumbers.add.top', '')
    await type('healthNumbers.add.bottom', '82')
    expect(needField()).toHaveTextContent('Fill in the top number to continue.')
  })

  it('blood sugar the first time: nothing preselected, "Choose the test type to continue.", no number box yet (NF-06)', async () => {
    await renderEntry({ number: 'bloodSugar' })
    await screen.findByTestId('healthNumbers.add.type.hba1c')
    expect(isSelected('healthNumbers.add.type.hba1c')).toBe(false)
    expect(isSelected('healthNumbers.add.type.fastingGlucose')).toBe(false)
    expect(needField()).toHaveTextContent('Choose the test type to continue.')
    expect(screen.queryByTestId('healthNumbers.add.value')).toBeNull()
  })

  it.each([
    ['bloodSugar', 'healthNumbers.add.type.hba1c'],
    ['cholesterol', 'healthNumbers.add.type.ldlCholesterol'],
  ] as const)('%s: a type chosen and no value says "Fill in the number to continue." (NF-07)', async (number, chip) => {
    await renderEntry({ number })
    await screen.findByTestId(chip)
    await press(chip)
    expect(screen.getByTestId('healthNumbers.add.value')).toBeTruthy()
    expect(needField()).toHaveTextContent('Fill in the number to continue.')
  })

  it('every field filled: no line and Next enabled; clearing a value brings its line back (NF-10)', async () => {
    await renderEntry()
    await fillBp('128', '82')
    expect(screen.queryByTestId('healthNumbers.add.state.needField', { includeHiddenElements: true })).toBeNull()
    expect(isDisabled('healthNumbers.add.next')).toBe(false)
    await type('healthNumbers.add.bottom', '')
    expect(needField()).toHaveTextContent('Fill in the bottom number to continue.')
  })
})

describe('test types and units (design 4.3 C, 4.5; case 9)', () => {
  it('HbA1c offers % and mmol/mol only, % preselected in Azerbaijan, read as words', async () => {
    await renderEntry({ number: 'bloodSugar', region: 'AZ' })
    await press((await screen.findByTestId('healthNumbers.add.type.hba1c')).props.testID)
    expect(isSelected('healthNumbers.add.unit.percent')).toBe(true)
    expect(screen.getByTestId('healthNumbers.add.unit.mmolPerMol').props.accessibilityLabel).toBe('millimoles per mole')
    expect(screen.queryByTestId('healthNumbers.add.unit.mgPerDl')).toBeNull()
  })

  it('the UK starts HbA1c on mmol/mol', async () => {
    await renderEntry({ number: 'bloodSugar', region: 'GB' })
    await press((await screen.findByTestId('healthNumbers.add.type.hba1c')).props.testID)
    expect(isSelected('healthNumbers.add.unit.mmolPerMol')).toBe(true)
  })

  it('after a reading, the last type used for the number is chosen and the pad opens on the value (4.3)', async () => {
    await renderEntry({ number: 'cholesterol', lastTypes: { cholesterol: 'non_hdl_cholesterol' } })
    await screen.findByTestId('healthNumbers.add.value')
    expect(isSelected('healthNumbers.add.type.nonHdlCholesterol')).toBe(true)
    expect(screen.getByTestId('healthNumbers.add.value').props.autoFocus).toBe(true)
  })

  it('no remembered type: the value box does not take focus by itself once a type is chosen', async () => {
    await renderEntry({ number: 'bloodSugar' })
    await press((await screen.findByTestId('healthNumbers.add.type.hba1c')).props.testID)
    expect(screen.getByTestId('healthNumbers.add.value').props.autoFocus).toBe(false)
  })

  it('a switched unit keeps the digits and is remembered when the reading is saved', async () => {
    const { services } = await renderEntry({ number: 'bloodSugar', region: 'AZ' })
    await press((await screen.findByTestId('healthNumbers.add.type.fastingGlucose')).props.testID)
    await type('healthNumbers.add.value', '110')
    await press('healthNumbers.add.unit.mgPerDl')
    expect(screen.getByTestId('healthNumbers.add.value').props.value).toBe('110')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
    await waitFor(() => expect(services.saved).toHaveLength(1))
    expect(services.saved[0]).toMatchObject({ numberType: 'fasting_glucose', value: 110, unit: 'mg/dL' })
    expect(services.units).toEqual([{ glucoseUnit: 'mg/dL' }])
  })
})

describe('saving a reading (design 4.8; cases 6, 25, 26; NF-11)', () => {
  it('BP 128/82, Next, Yes, Save reading: one manual row dated today, the toast, then closes (case 6)', async () => {
    const { services, onClose } = await renderEntry()
    await fillBp('128', '82')
    await press('healthNumbers.add.next')

    expect(screen.getByTestId('healthNumbers.add.step')).toHaveTextContent('2 of 2')
    expect(screen.getByTestId('healthNumbers.add.target')).toHaveTextContent('Is it in the target range your doctor gave you?', { exact: false })
    expect(screen.getByTestId('healthNumbers.add.target')).toHaveTextContent('128/82 mmHg · Today', { exact: false })
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(services.saved).toEqual([
      { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-11-30', inTargetRange: 'yes', source: 'manual' },
    ])
    expect(healthNumbersToast.current()).toBe('healthNumbers.entry.saved')
    expect(services.units).toEqual([])
  })

  it('Back from step 2 does not open the number pad over the page again', async () => {
    await renderEntry()
    expect((await screen.findByTestId('healthNumbers.add.top')).props.autoFocus).toBe(true)
    await fillBp('128', '82')
    expect(screen.getByTestId('healthNumbers.add.top').props.autoFocus).toBe(true)
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.back')
    expect(screen.getByTestId('healthNumbers.add.top').props.autoFocus).toBe(false)
  })

  it('step 2: no answer preselected; Save reading disabled with "Choose an answer to save." (case 25, 26, NF-11)', async () => {
    const { services } = await renderEntry()
    await fillBp('128', '82')
    await press('healthNumbers.add.next')
    expect(isSelected('healthNumbers.add.target.yes')).toBe(false)
    expect(isSelected('healthNumbers.add.target.no')).toBe(false)
    expect(isSelected('healthNumbers.add.target.notSure')).toBe(false)
    expect(isDisabled('healthNumbers.add.save')).toBe(true)
    expect(screen.getByTestId('healthNumbers.add.target.state.needAnswer', { includeHiddenElements: true })).toHaveTextContent('Choose an answer to save.')
    await press('healthNumbers.add.target.notSure')
    expect(screen.queryByTestId('healthNumbers.add.target.state.needAnswer', { includeHiddenElements: true })).toBeNull()
    expect(services.saved).toEqual([])
  })

  it('a failed write keeps the values and the answer and says so; Save again writes one row (case 19, E7)', async () => {
    const { services, onClose } = await renderEntry()
    await fillBp('128', '82')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.no')
    services.failNextSave = true
    await press('healthNumbers.add.save')
    expect(await screen.findByTestId('healthNumbers.add.state.saveError')).toHaveTextContent("Couldn't save that. Try again.")
    expect(isSelected('healthNumbers.add.target.no')).toBe(true)
    expect(onClose).not.toHaveBeenCalled()

    await press('healthNumbers.add.save')
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(services.saved).toHaveLength(1)
    expect(services.saved[0]?.inTargetRange).toBe('no')
  })

  it('Yesterday from the date sheet saves yesterday\'s date', async () => {
    const { services } = await renderEntry()
    await fillBp('128', '82')
    expect(screen.getByTestId('healthNumbers.add.when')).toHaveTextContent('Today · Change')
    await press('healthNumbers.add.when')
    await press('healthNumbers.when.option.yesterday')
    await press('healthNumbers.when.done')
    expect(screen.getByTestId('healthNumbers.add.when')).toHaveTextContent('Yesterday · Change')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
    await waitFor(() => expect(services.saved[0]?.measuredOn).toBe('2026-11-29'))
  })
})

// The date is the calendar date (Q-H2): the page can stay open into the next day.
describe('open over midnight', () => {
  const when = () => screen.getByTestId('healthNumbers.add.when')
  let clock: Date
  beforeEach(() => {
    jest.useFakeTimers()
    clock = new Date(2026, 10, 30, 23, 50)
  })
  afterEach(() => {
    jest.useRealTimers()
  })
  const open = () => renderEntry({ now: () => clock })
  const passMidnight = async () => {
    clock = new Date(2026, 11, 1, 0, 1)
    await act(async () => void (await jest.advanceTimersByTimeAsync(11 * 60 * 1000)))
  }
  const saveIt = async () => {
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)))
  }

  it('nothing typed yet: "Today" is the new day, also when it is saved', async () => {
    const { services } = await open()
    await screen.findByTestId('healthNumbers.add.top')
    await passMidnight()
    expect(when()).toHaveTextContent('Today · Change')
    await fillBp('128', '82')
    await saveIt()
    expect(services.saved.map(({ measuredOn }) => measuredOn)).toEqual(['2026-12-01'])
  })

  it('a value typed before midnight keeps its date, now called "Yesterday"', async () => {
    const { services } = await open()
    await fillBp('128', '82')
    await passMidnight()
    expect(when()).toHaveTextContent('Yesterday · Change')
    expect(screen.getByTestId('healthNumbers.add.top').props.value).toBe('128')
    await saveIt()
    expect(services.saved.map(({ measuredOn }) => measuredOn)).toEqual(['2026-11-30'])
  })

  it('a date chosen before midnight stays that date, with nothing typed too', async () => {
    await open()
    await screen.findByTestId('healthNumbers.add.top')
    await press('healthNumbers.add.when')
    await press('healthNumbers.when.option.today')
    await press('healthNumbers.when.done')
    await passMidnight()
    expect(when()).toHaveTextContent('Yesterday · Change')
  })

  it('"Today" chosen after midnight, in a window that was already open, saves the new date', async () => {
    const { services } = await open()
    await fillBp('128', '82')
    await press('healthNumbers.add.when')
    await passMidnight()
    expect(isSelected('healthNumbers.when.option.yesterday')).toBe(true)
    await press('healthNumbers.when.option.today')
    await press('healthNumbers.when.done')
    expect(when()).toHaveTextContent('Today · Change')
    await saveIt()
    expect(services.saved.map(({ measuredOn }) => measuredOn)).toEqual(['2026-12-01'])
  })

  it('a return to the app the next morning reads the date again, without waiting for a timer', async () => {
    const listeners = new Set<(state: AppStateStatus) => void>()
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.add(listener)
      return { remove: () => void listeners.delete(listener) }
    })
    await open()
    await fillBp('128', '82')
    clock = new Date(2026, 11, 1, 8, 0)
    await act(async () => listeners.forEach((listener) => listener('active')))
    expect(when()).toHaveTextContent('Yesterday · Change')
  })
})

describe('blocked values (design 4.7; cases 11, 12)', () => {
  it('systolic 45: the blocked line, Next stays blocked until the value changes, nothing saved', async () => {
    const { services } = await renderEntry()
    await fillBp('45', '30')
    await press('healthNumbers.add.next')
    expect(screen.getByTestId('healthNumbers.add.state.blocked')).toHaveTextContent(
      "This doesn't look like a blood pressure reading. Check the number and the unit.",
    )
    expect(isDisabled('healthNumbers.add.next')).toBe(true)
    // The disabled Next says why to a screen reader, as the missing-field hint does (SR-01).
    expect(screen.getByTestId('healthNumbers.add.next').props.accessibilityHint).toBe(
      "This doesn't look like a blood pressure reading. Check the number and the unit.",
    )
    expect(screen.getByTestId('healthNumbers.add.step')).toHaveTextContent('1 of 2')
    await type('healthNumbers.add.top', '128')
    expect(screen.queryByTestId('healthNumbers.add.state.blocked')).toBeNull()
    expect(isDisabled('healthNumbers.add.next')).toBe(false)
    expect(services.saved).toEqual([])
  })

  it('HbA1c "42" in %: the unit line and "Change to mmol/mol" switch the chip, keep the digits, and Next works', async () => {
    await renderEntry({ number: 'bloodSugar', region: 'AZ' })
    await press((await screen.findByTestId('healthNumbers.add.type.hba1c')).props.testID)
    await type('healthNumbers.add.value', '42')
    await press('healthNumbers.add.next')
    expect(screen.getByTestId('healthNumbers.add.state.blocked')).toHaveTextContent(
      "This doesn't look like a blood sugar reading. Check the number and the unit. This looks like it's in mmol/mol.",
    )
    expect(screen.getByTestId('healthNumbers.check.button.unit')).toHaveTextContent('Change to mmol/mol')
    await press('healthNumbers.check.button.unit')
    expect(isSelected('healthNumbers.add.unit.mmolPerMol')).toBe(true)
    expect(screen.getByTestId('healthNumbers.add.value').props.value).toBe('42')
    expect(screen.queryByTestId('healthNumbers.add.state.blocked')).toBeNull()
    await press('healthNumbers.add.next')
    expect(screen.getByTestId('healthNumbers.add.target')).toBeTruthy()
  })

  it('80 / 90: "The top number should be larger…"', async () => {
    await renderEntry()
    await fillBp('80', '90')
    await press('healthNumbers.add.next')
    expect(screen.getByTestId('healthNumbers.add.state.blocked')).toHaveTextContent(
      'The top number should be larger than the bottom number. Check both.',
    )
  })
})

describe('the confirm sheet (design 4.7; cases 13, 14, 16)', () => {
  const toConfirm = async (options: Options = {}) => {
    const rendered = await renderEntry(options)
    await fillBp('185', '95')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
    return rendered
  }

  it('BP 185/95 today in Azerbaijan: body, urgent line, "Call 112", re-measure and doctor lines; nothing saved yet', async () => {
    const { services } = await toConfirm({ region: 'AZ' })
    const sheet = screen.getByTestId('healthNumbers.check.confirm')
    expect(sheet).toHaveTextContent('Please check this reading', { exact: false })
    expect(sheet).toHaveTextContent('You entered 185/95 mmHg. Is that right?', { exact: false })
    expect(screen.getByTestId('healthNumbers.check.confirm.line.urgent')).toHaveTextContent('If you feel unwell now, call 112.')
    expect(screen.getByTestId('healthNumbers.check.confirm.button.call')).toHaveTextContent('Call 112', { exact: false })
    expect(screen.getByTestId('healthNumbers.check.confirm.line.remeasure')).toBeTruthy()
    expect(screen.getByTestId('healthNumbers.check.confirm.line.doctor')).toBeTruthy()
    expect(services.saved).toEqual([])
  })

  it('Japan calls 119; the button opens the dialler and saves nothing', async () => {
    const { services } = await toConfirm({ region: 'JP' })
    expect(screen.getByTestId('healthNumbers.check.confirm.button.call')).toHaveTextContent('Call 119', { exact: false })
    await press('healthNumbers.check.confirm.button.call')
    expect(services.dialled).toEqual(['119'])
    expect(services.saved).toEqual([])
  })

  it('"Yes, save it" saves the reading unchanged, with the answer given', async () => {
    const { services, onClose } = await toConfirm()
    await press('healthNumbers.check.confirm.button.yes')
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(services.saved).toEqual([
      { numberType: 'blood_pressure', value: 185, valueSecondary: 95, unit: 'mmHg', measuredOn: '2026-11-30', inTargetRange: 'yes', source: 'manual' },
    ])
  })

  it('"Change it" goes back to step 1 with the values; the answer is kept', async () => {
    const { services } = await toConfirm()
    await press('healthNumbers.check.confirm.button.change')
    expect(screen.getByTestId('healthNumbers.add.step')).toHaveTextContent('1 of 2')
    expect(screen.getByTestId('healthNumbers.add.top').props.value).toBe('185')
    await type('healthNumbers.add.top', '150')
    await press('healthNumbers.add.next')
    expect(isSelected('healthNumbers.add.target.yes')).toBe(true)
    expect(services.saved).toEqual([])
  })

  it('dated yesterday: the doctor line only (case 14)', async () => {
    await renderEntry()
    await fillBp('185', '95')
    await press('healthNumbers.add.when')
    await press('healthNumbers.when.option.yesterday')
    await press('healthNumbers.when.done')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
    expect(screen.getByTestId('healthNumbers.check.confirm.line.doctor')).toBeTruthy()
    expect(screen.queryByTestId('healthNumbers.check.confirm.line.urgent')).toBeNull()
    expect(screen.queryByTestId('healthNumbers.check.confirm.button.call')).toBeNull()
    expect(screen.queryByTestId('healthNumbers.check.confirm.line.remeasure')).toBeNull()
  })
})

describe('leaving (design 5.1 E8, E10; cases 3, 5, 18)', () => {
  it('Back with nothing typed closes at once', async () => {
    const { onClose } = await renderEntry({ number: 'cholesterol' })
    await press((await screen.findByTestId('healthNumbers.add.back')).props.testID)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Back with a value asks first; "Keep editing" stays, "Discard" closes and saves nothing', async () => {
    const { onClose, services } = await renderEntry()
    await fillBp('128', '')
    await press('healthNumbers.add.back')
    expect(screen.getByTestId('healthNumbers.discard')).toHaveTextContent('Discard this reading?', { exact: false })
    await press('healthNumbers.discard.button.keep')
    expect(onClose).not.toHaveBeenCalled()
    await press('healthNumbers.add.back')
    await press('healthNumbers.discard.button.confirm')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(services.saved).toEqual([])
  })

  it('Back on step 2 returns to step 1 with the values kept', async () => {
    await renderEntry()
    await fillBp('128', '82')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.back')
    expect(screen.getByTestId('healthNumbers.add.step')).toHaveTextContent('1 of 2')
    expect(screen.getByTestId('healthNumbers.add.bottom').props.value).toBe('82')
  })

  it('health information off: closes to Home with no message', async () => {
    const { onHome } = await renderEntry({ consent: false })
    await waitFor(() => expect(onHome).toHaveBeenCalled())
    expect(screen.queryByTestId('healthNumbers.add')).toBeNull()
  })

  it('a slow start from a link: waits for the agreement, stays, and keeps the test type used last (RF-205)', async () => {
    let finishRead: (count: number) => void = () => undefined
    const { onHome } = await renderEntry({ number: 'bloodSugar', lastTypes: { bloodSugar: 'hba1c' }, readFirst: () => new Promise((resolve) => { finishRead = resolve }) })
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 60))))
    expect(screen.getByTestId('healthNumbers.add')).toBeOnTheScreen()
    expect(onHome).not.toHaveBeenCalled()

    await act(async () => finishRead(0))
    expect(await screen.findByTestId('healthNumbers.add.value')).toBeOnTheScreen()
    expect(isSelected('healthNumbers.add.type.hba1c')).toBe(true)
    expect(onHome).not.toHaveBeenCalled()
  })

  it('opened by a link with setup not finished: goes Home, which goes on with setup, and no reading can be typed (RF-205)', async () => {
    const { onHome } = await renderEntry({ completedAt: null })
    await waitFor(() => expect(onHome).toHaveBeenCalled())
    expect(screen.queryByTestId('healthNumbers.add')).toBeNull()
  })

  it('a start that cannot read the answers: the error with "Try again", then the entry (RF-205)', async () => {
    let attempts = 0
    const readFirst = async () => {
      attempts += 1
      if (attempts === 1) throw new Error('database')
      return 0
    }
    const { onHome } = await renderEntry({ readFirst })
    await fireEvent.press(await screen.findByTestId('onboarding.storageError.tryAgain'))
    expect(await screen.findByTestId('healthNumbers.add.top')).toBeOnTheScreen()
    expect(onHome).not.toHaveBeenCalled()
  })

  // A window removed while it is open leaves VoiceOver with nothing to read in the next one (AppModal).
  it.each([
    ['the "please check" sheet', 'healthNumbers.check.confirm', ['healthNumbers.add.next', 'healthNumbers.add.target.yes', 'healthNumbers.add.save']],
    ['the discard question', 'healthNumbers.discard', ['healthNumbers.add.back']],
  ])('health information turned off with %s open: it closes before the screen goes, and nothing typed is kept', async (_name, testID, presses) => {
    const windows = watchWindows()
    const { onHome, services } = await renderEntry()
    await fillBp('185', '95')
    for (const button of presses) await press(button)
    expect(screen.getByTestId(testID)).toBeOnTheScreen()

    expect(onHome).not.toHaveBeenCalled()
    let windowsAtHome = -1
    onHome.mockImplementation(() => {
      windowsAtHome = screen.queryAllByTestId(testID, { includeHiddenElements: true }).length
    })
    await act(async () => account.recordHealthConsent(false, 'en'))
    expect(screen.queryAllByTestId(/^healthNumbers\./, { includeHiddenElements: true })).toEqual([])
    windows.expectNoneRemovedOpen()
    await waitFor(() => expect(onHome).toHaveBeenCalledTimes(1))
    expect(windowsAtHome).toBe(0)

    await act(async () => account.recordHealthConsent(true, 'en'))
    expect((await screen.findByTestId('healthNumbers.add.top')).props.value).toBe('')
    expect(screen.getByTestId('healthNumbers.add.bottom').props.value).toBe('')
    expect(screen.queryByTestId(testID)).toBeNull()
    expect(services.saved).toEqual([])
  })
})

describe('the chooser (design 4.1)', () => {
  it('no number: three numbers in fixed order; choosing one opens its entry', async () => {
    await renderEntry({ number: null })
    expect(await screen.findByTestId('healthNumbers.add.title')).toHaveTextContent('Add a reading')
    expect(screen.getByTestId('healthNumbers.add.choose.bloodPressure')).toHaveTextContent('Blood pressure')
    expect(screen.getByTestId('healthNumbers.add.choose.bloodSugar')).toHaveTextContent('Blood sugar')
    expect(screen.getByTestId('healthNumbers.add.choose.cholesterol')).toHaveTextContent('Cholesterol')
    await press('healthNumbers.add.choose.cholesterol')
    expect(await screen.findByTestId('healthNumbers.add.type.ldlCholesterol')).toBeTruthy()
    expect(screen.getByTestId('healthNumbers.add.title')).toHaveTextContent('Cholesterol')
  })
})

describe('the blood pressure boxes and the iOS toolbar (design 4.4; case 55)', () => {
  it('default text: side by side with "/" between them, hidden from the screen reader', async () => {
    await renderEntry()
    await screen.findByTestId('healthNumbers.add.top')
    expect(screen.queryByTestId('healthNumbers.add.slash')).toBeNull()
    const slash = screen.getByTestId('healthNumbers.add.slash', { includeHiddenElements: true })
    expect(slash).toHaveTextContent('/')
    expect(slash.props.importantForAccessibility).toBe('no')
    expect(slash.props.accessibilityElementsHidden).toBe(true)
  })

  it('from 150% text: stacked, no "/"', async () => {
    mockFontScale = 1.5
    await renderEntry()
    await screen.findByTestId('healthNumbers.add.top')
    expect(screen.queryByTestId('healthNumbers.add.slash', { includeHiddenElements: true })).toBeNull()
  })

  it('"Next field" on the top box focuses the bottom box', async () => {
    const focus = jest.spyOn(TextInput.prototype, 'focus')
    await renderEntry()
    await screen.findByTestId('healthNumbers.add.top')
    expect(screen.getByTestId('healthNumbers.add.top').props.inputAccessoryViewID).toBe('healthNumbers.add.top.toolbar')
    expect(screen.getByTestId('healthNumbers.add.top.toolbar.next')).toHaveTextContent('Next field')
    focus.mockClear()
    await pressKeyboardToolbar('healthNumbers.add.top.toolbar.next')
    expect(focus).toHaveBeenCalledTimes(1)
    expect((focus.mock.contexts[0] as { props: { testID: string } }).props.testID).toBe('healthNumbers.add.bottom')
  })

  it('"Done" closes the pad; the last box has no "Next field"', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss')
    await renderEntry()
    await screen.findByTestId('healthNumbers.add.bottom')
    expect(screen.queryByTestId('healthNumbers.add.bottom.toolbar.next')).toBeNull()
    expect(screen.getByTestId('healthNumbers.add.bottom.toolbar.done')).toHaveTextContent('Done')
    await pressKeyboardToolbar('healthNumbers.add.bottom.toolbar.done')
    expect(dismiss).toHaveBeenCalledTimes(1)
  })
  // RF-106: in place, the toolbar view is a screen-wide, toolbar-high block that hid the label and the top of the
  // single sugar box when it carried the background colour. It must stay clear (the colour is on the toolbar, which the
  // keyboard shows) and take no touches.
  it.each([
    ['bloodSugar', 'healthNumbers.add.value.toolbar'],
    ['bloodPressure', 'healthNumbers.add.top.toolbar'],
  ] as const)('%s: the toolbar view takes no room and covers nothing in the field', async (number, toolbarId) => {
    await renderEntry({ number, lastTypes: { bloodSugar: 'hba1c' } })
    const done = await screen.findByTestId(`${toolbarId}.done`)
    const holder = screen.getByTestId(`${toolbarId}.holder`, { includeHiddenElements: true })
    expect(holder.props.pointerEvents).toBe('none')
    expect(holder).toHaveStyle({ position: 'absolute' })
    expect(holder).toContainElement(done)
    // Walk up from "Done": the toolbar row carries the colour, the InputAccessoryView itself has none.
    const ancestors: (typeof done)[] = []
    for (let node = done.parent; node; node = node.parent) ancestors.push(node)
    const accessoryIndex = ancestors.findIndex((node) => node.props.nativeID === toolbarId)
    expect(accessoryIndex).toBeGreaterThan(0)
    expect(ancestors[accessoryIndex]?.props.backgroundColor).toBeUndefined()
    // Only the nodes between "Done" and the accessory view: the screen root has its own background colour.
    const inToolbar = ancestors.slice(0, accessoryIndex)
    expect(inToolbar.some((node) => JSON.stringify(node.props.style ?? {}).includes('backgroundColor'))).toBe(true)
  })
})
