import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { eraseHealthData, readHealthEraseCount, type HealthNumberInput } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import AddEntryRoute from './app/add/[question]'
import AddAlcoholRoute from './app/add/alcohol/[question]'
import AreaRoute from './app/area/[pillar]/index'
import ReadingRoute from './app/health-numbers/[id]'
import AddReadingRoute from './app/health-numbers/add'
import ProfileEntryRoute from './app/profile/[field]'
import PastReadingsRoute from './app/health-numbers/index'
import { newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { HealthNumbersToastHost, healthNumbersToast, NotSavedToastHost } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useOnboarding } from './hooks'
import { notSavedToast } from './notSavedToast'
import { createPastReadingsStore } from './pastReadings'
import { noPastReadingsSafeguards } from './noSafeguardsTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import type * as WindowTestHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createWatchedAppModal())

// RF-250, part 3: the health agreement stops counting between the tap and the save, on every page that saves a reading, the
// blood sugar choice or a periodic answer. Only the database knows it, as when another phone's "no" has just been downloaded.
// The app's own routes, stores and database (design README 7.1).

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>
let mockApp: App
// Runs before each write of a reading or of the blood sugar choice.
let mockBeforeWrite: () => Promise<void>
// The app itself hears of the "no", as after a download.
let mockTellApp: () => Promise<unknown>
const Listener = () => {
  const { recordHealthConsent } = useOnboarding()
  mockTellApp = () => recordHealthConsent(false, 'en')
  return null
}

const mockReadings = (): App['readings'] => ({
  ...mockApp.readings,
  insertReading: async (...values) => (await mockBeforeWrite(), mockApp.readings.insertReading(...values)),
  updateReading: async (...values) => (await mockBeforeWrite(), mockApp.readings.updateReading(...values)),
  answerImported: async (...values) => (await mockBeforeWrite(), mockApp.readings.answerImported(...values)),
})
const mockSettings = (): App['readingSettings'] => ({
  ...mockApp.readingSettings,
  saveSettings: async (...values) => (await mockBeforeWrite(), mockApp.readingSettings.saveSettings(...values)),
})
const mockOpenStore = async () => createPastReadingsStore(mockApp.readings, { ...noPastReadingsSafeguards, onExternalChange: mockApp.readingChanges.subscribe, readHealthEraseCount: () => readHealthEraseCount(mockApp.db) })
jest.mock('./onboardingServices', () => ({
  openAppPastReadingsStore: () => mockOpenStore(),
  appReadingChanges: { notify: () => mockApp.readingChanges.notify() },
  openAppSync: async () => ({
    healthNumbers: mockReadings(),
    healthNumberSettings: mockSettings(),
    deviceId: 'device',
    request: () => undefined,
    recordEvent: async () => undefined,
  }),
}))
const mockNewId = () => newTestId()
jest.mock('expo-crypto', () => ({ randomUUID: () => mockNewId() }))

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockBeforeWrite = async () => undefined
})
afterEach(async () => {
  await act(async () => {
    notSavedToast.dismiss()
    healthNumbersToast.dismiss()
  })
  jest.restoreAllMocks()
})

const settle = async () => {
  for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const type = async (testID: string, text: string) => void (await fireEvent.changeText(await screen.findByTestId(testID), text))

const pressure: HealthNumberInput = { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-11-30', inTargetRange: 'yes', source: 'manual' }
const sugar: HealthNumberInput = { ...pressure, numberType: 'hba1c', value: 39, valueSecondary: null, unit: 'mmol/mol' }
const stamp = { updatedAt: '2026-12-01T10:00:00.000Z', newId: newTestId }

type Setup = { fill?: () => Promise<string | void>; onboarding?: AreasToAddSetup['onboarding'] }
const profile = { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: null, wheelchair: false, hideWeight: false } as const
// `fill` can return the ID that stands for `$0` in the link.
const open = async (url: string, { fill, onboarding }: Setup = {}) => {
  mockApp = await setUpAreasToAdd({ onboarding: { profile, ...onboarding } })
  const id = (await fill?.()) ?? ''
  const app = mockApp
  const view = await renderRouter(
    {
      _layout: () => (
        <app.Providers>
          <Stack screenOptions={{ headerShown: false }} />
          <Listener />
          <HealthNumbersToastHost />
          <NotSavedToastHost />
        </app.Providers>
      ),
      index: () => <Text>Home</Text>,
      'add/[question]': AddEntryRoute,
      'add/alcohol/[question]': AddAlcoholRoute,
      'profile/index': () => <Text>Profile</Text>,
      'profile/[field]': ProfileEntryRoute,
      'area/[pillar]/index': AreaRoute,
      'health-numbers/index': PastReadingsRoute,
      'health-numbers/[id]': ReadingRoute,
      'health-numbers/add': AddReadingRoute,
    },
    { initialUrl: url.replace('$0', id) },
  )
  await settle()
  await app.db.run('DELETE FROM sync_outbox')
  const stored = async () => [
    await app.db.getAll('SELECT id, value, value_secondary, in_target_range, deleted FROM health_numbers ORDER BY id'),
    await app.db.getAll('SELECT blood_sugar_left_out FROM health_number_settings'),
    await app.db.getAll('SELECT answer_type, value FROM periodic_answers'),
    // Without the "no" itself.
    (await app.queued()).filter((table) => table !== 'consents'),
  ]
  const sayNo = () => storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-02T14:59:00.000Z' })
  return { ...app, stored, sayNo, path: () => view.getPathname() }
}

const refusedText = /That wasn't saved, because health information is off\.$/
const expectRefused = () => {
  expect(screen.getByTestId('notSaved.toast')).toHaveTextContent(refusedText)
  expect(screen.queryByTestId('home.toast.healthNumbers')).toBeNull()
  expect(screen.queryByText(/[Tt]ry again/)).toBeNull()
}

const typePressure = async () => {
  await type('healthNumbers.add.top', '124')
  await type('healthNumbers.add.bottom', '80')
  await press('healthNumbers.add.next')
}
const addPressure = async () => void (await mockApp.readings.insertReading(pressure, stamp))
const importPressure = async () => {
  const measuredAt = new Date(2026, 11, 2, 8, 40).toISOString()
  await mockApp.readings.settleImported({ readings: [{ measuredAt, measuredOn: '2026-12-02', systolic: 131, diastolic: 84 }], from: measuredAt, to: measuredAt, isAllowed: false }, stamp)
}
const idOf = async (fill: () => Promise<void>) => {
  await fill()
  const [row] = await mockApp.db.getAll<{ id: string }>('SELECT id FROM health_numbers')
  if (!row) throw new Error('No reading')
  return row.id
}

type Case = { url: string; fill?: () => Promise<string | void>; before?: () => Promise<void>; save: () => Promise<void> }
const pages: Record<string, Case> = {
  'a new reading': {
    url: '/health-numbers/add?number=bloodPressure',
    before: async () => {
      await typePressure()
      await press('healthNumbers.add.target.yes')
    },
    save: () => press('healthNumbers.add.save'),
  },
  'a changed reading': {
    url: '/health-numbers/$0',
    fill: () => idOf(addPressure),
    before: typePressure,
    save: () => press('healthNumbers.add.save'),
  },
  'the answer for a reading from the health app': {
    url: '/health-numbers/$0',
    fill: () => idOf(importPressure),
    before: () => press('healthNumbers.imported.yes'),
    save: () => press('healthNumbers.imported.save'),
  },
  'the switch on the blood sugar entry': {
    url: '/health-numbers/add?number=bloodSugar',
    save: async () => {
      await fireEvent(screen.getByTestId('healthNumbers.add.sugarLeaveOut'), 'valueChange', true)
      await settle()
    },
  },
  'a weight': { url: '/add/weight', before: () => type('area.add.field', '75'), save: () => press('area.add.save') },
  'a weight after "Is this right?"': {
    url: '/add/weight',
    before: async () => {
      await type('area.add.field', '290')
      await press('area.add.save')
    },
    save: () => press('valueCheck.window.confirm'),
  },
  'a waist': { url: '/add/waist', before: () => type('area.add.field', '90'), save: () => press('area.add.save') },
  'close people': { url: '/add/closePeople', save: () => press('area.add.answer.3to5') },
  groups: { url: '/add/groups', save: () => press('area.add.answer.no') },
  purpose: { url: '/add/purpose', before: () => press('area.add.answer.4'), save: () => press('area.add.answer.3') },
}

it.each(Object.keys(pages))('%s: the page closes to Home, the toast says why, and nothing is stored', async (name) => {
  const { url, fill, before, save } = pages[name] ?? { url: '', save: async () => undefined }
  const app = await open(url, { fill })
  await before?.()
  const stored = await app.stored()
  await app.sayNo()
  await save()
  expect(app.path()).toBe('/')
  expectRefused()
  expect(await app.stored()).toEqual(stored)
})

describe('on the Health numbers page', () => {
  const link = { leaveOut: 'area.detail.reading.bloodSugar.leaveOut', addBack: 'area.detail.reading.bloodSugar.addBack' }
  it.each([
    ['"Leave blood sugar out of my score"', false, link.leaveOut],
    ['"Count it again"', true, link.addBack],
  ])('%s: the link stays as it was, with the toast', async (_name, isLeftOut, tapped) => {
    const app = await open('/area/healthNumbers', {
      fill: async () => {
        await mockApp.readings.insertReading(sugar, stamp)
        if (isLeftOut) await mockApp.readingSettings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-01' }, stamp)
      },
    })
    const stored = await app.stored()
    await app.sayNo()
    await press(tapped)
    expect(app.path()).toBe('/area/healthNumbers')
    expect(screen.getByTestId(tapped)).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.state.leaveOutError')).toBeNull()
    expectRefused()
    expect(await app.stored()).toEqual(stored)
  })
})

// RF-250, part 4: the answers of setup that can be given and changed later, and the strength days.
describe('strength, alcohol and wheelchair use', () => {
  const savedAnswers = async (app: Awaited<ReturnType<typeof open>>) => {
    const { alcohol, drinking, profile } = await app.storedAnswers()
    return [alcohol, drinking, profile.wheelchair, await app.db.getAll('SELECT strength_days FROM weekly_answers'), await app.db.getAll('SELECT wheelchair FROM profile')]
  }
  it.each<[string, string, AreasToAddSetup['onboarding'], string[], string]>([
    ['the strength days', '/add/strength', {}, ['area.add.strength.days.increase', 'area.add.save'], '/'],
    ['alcohol', '/add/alcohol', {}, ['area.add.answer.noOrRarely'], '/'],
    ['"Yes" to alcohol, which keeps the page open when it is saved', '/add/alcohol', {}, ['area.add.answer.yes'], '/'],
    // To "Do you drink alcohol?", which then closes too.
    ['one of the three alcohol questions', '/add/alcohol/days', { alcohol: 'yes' }, ['area.add.alcoholDays.answer.2'], '/'],
    ['wheelchair use in Profile', '/profile/wheelchair', { profile: { ...profile, wheelchair: false } }, ['profile.edit.wheelchair.answer.yes'], '/profile'],
  ])('%s: the page closes, the toast says why, and nothing is stored', async (_name, url, onboarding, taps, closesTo) => {
    const app = await open(url, { onboarding })
    const before = await savedAnswers(app)
    for (const tap of taps.slice(0, -1)) await press(tap)
    await app.sayNo()
    await press(taps.at(-1) ?? '')
    expect(app.path()).toBe(closesTo)
    expectRefused()
    expect(await savedAnswers(app)).toEqual(before)
  })

  it('the wheelchair question on the Activity page: the toast, and the question stays', async () => {
    const app = await open('/area/activity', { onboarding: { profile: { ...profile, wheelchair: null } } })
    const before = await savedAnswers(app)
    await app.sayNo()
    await press('area.detail.wheelchair.answer.no')
    expectRefused()
    expect(app.path()).toBe('/area/activity')
    expect(await savedAnswers(app)).toEqual(before)
  })

  it.each([
    ['in Profile', '/profile/wheelchair', 'profile.edit.wheelchair.answer.yes', '/profile'],
    ['on the Activity page', '/area/activity', 'area.detail.wheelchair.answer.yes', '/area/activity'],
  ])('wheelchair use %s, and the "no" comes between its two writes: it is saved, and nothing says otherwise, also after a restart', async (_name, url, tap, closesTo) => {
    const app = await open(url, { onboarding: { profile: { ...profile, wheelchair: null } } })
    const save = app.profile.save
    jest.spyOn(app.profile, 'save').mockImplementationOnce(async (...values) => {
      const result = await save(...values)
      await app.sayNo()
      return result
    })
    await press(tap)
    expect(app.path()).toBe(closesTo)
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
    expect(screen.queryByText(/[Tt]ry again/)).toBeNull()
    expect(await app.profile.load()).toMatchObject({ wheelchair: true })
    await screen.unmount()
    const again = await setUpAreasToAdd({ restartOn: app.db })
    const seen: { wheelchair?: boolean | null } = {}
    const Probe = () => {
      seen.wheelchair = useOnboarding().answers.profile.wheelchair
      return null
    }
    await render(<again.Providers><Probe /></again.Providers>)
    await settle()
    expect(seen.wheelchair).toBe(true)
  })

  it('"Clear" works also when the agreement was never answered', async () => {
    const app = await open('/add/alcohol/days', { onboarding: { alcohol: 'yes', drinking: { days: '2', usual: null, most: null } } })
    await app.db.run('DELETE FROM consents')
    await press('area.add.alcoholDays.clear')
    expect((await app.storedAnswers()).drinking?.days ?? null).toBeNull()
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
  })

  it('"Clear" on one of the three questions works without the agreement', async () => {
    const app = await open('/add/alcohol/days', { onboarding: { alcohol: 'yes', drinking: { days: '2', usual: null, most: null } } })
    await app.sayNo()
    await press('area.add.alcoholDays.clear')
    expect((await app.storedAnswers()).drinking?.days ?? null).toBeNull()
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
  })
})

it('quick taps on the switch: one toast, not one for each', async () => {
  const app = await open('/health-numbers/add?number=bloodSugar')
  await app.sayNo()
  const count = notSavedToast.count()
  const toggle = screen.getByTestId('healthNumbers.add.sugarLeaveOut')
  await act(async () => {
    for (const value of [true, false, true]) void fireEvent(toggle, 'valueChange', value)
  })
  await settle()
  expect(notSavedToast.count()).toBe(count + 1)
})

it('the date window opened while the switch is saved, then refused: it closes before the page goes', async () => {
  const windows = watchWindows()
  const app = await open('/health-numbers/add?number=bloodSugar')
  let write: () => void = () => undefined
  const held = new Promise<void>((resolve) => (write = resolve))
  mockBeforeWrite = () => held
  await fireEvent(screen.getByTestId('healthNumbers.add.sugarLeaveOut'), 'valueChange', true)
  await press('healthNumbers.add.when')
  expect(screen.getByTestId('healthNumbers.when.sheet')).toBeOnTheScreen()
  await app.sayNo()
  await act(async () => write())
  await settle()
  expect(app.path()).toBe('/')
  expectRefused()
  windows.expectNoneRemovedOpen()
})

it.each([
  ['typed', addPressure, 'healthNumbers.edit.button.delete'],
  ['from the health app', importPressure, 'healthNumbers.imported.button.delete'],
])('deleting a reading works without the agreement (%s)', async (_name, fill, button) => {
  const app = await open('/health-numbers/$0', { fill: () => idOf(fill) })
  await press(button)
  await app.sayNo()
  await press('healthNumbers.delete.button.confirm')
  expect(await app.readings.listReadings()).toEqual([])
  expect(await app.readings.listImportedReadings()).toEqual([])
  expect(screen.getByTestId('home.toast.healthNumbers')).toHaveTextContent(/Reading deleted\./)
  expect(screen.queryByTestId('notSaved.toast')).toBeNull()
})

describe('while a typed reading is being saved', () => {
  const startSave = async () => {
    const app = await open('/')
    await act(async () => router.push('/health-numbers/add?number=bloodPressure'))
    await settle()
    await typePressure()
    await press('healthNumbers.add.target.yes')
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    mockBeforeWrite = () => held
    await press('healthNumbers.add.save')
    const finish = async () => {
      await act(async () => write())
      await settle()
    }
    return { app, finish }
  }

  it('Back, another answer and a second "Save" do nothing; it is saved once', async () => {
    const { app, finish } = await startSave()
    await press('healthNumbers.add.target.no')
    expect(screen.getByTestId('healthNumbers.add.target.yes')).toBeSelected()
    await press('healthNumbers.add.save')
    await press('healthNumbers.add.back')
    expect(screen.getByTestId('healthNumbers.add.target')).toBeOnTheScreen()
    await finish()
    expect(app.path()).toBe('/')
    expect((await app.readings.listReadings()).map(({ inTargetRange }) => inTargetRange)).toEqual(['yes'])
  })

  it.each([
    ['saved', false],
    ['refused', true],
  ])('another page on top stays when it is %s, and the message about a refusal waits', async (_name, isRefused) => {
    const { app, finish } = await startSave()
    await act(async () => router.push('/area/food'))
    await settle()
    if (isRefused) await app.sayNo()
    await finish()
    expect(app.path()).toBe('/area/food')
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
    await act(async () => router.back())
    await settle()
    expect(app.path()).toBe('/')
    if (isRefused) expectRefused()
    expect(await app.readings.listReadings()).toHaveLength(isRefused ? 0 : 1)
  })
})

describe('a periodic answer is being saved', () => {
  const hold = (app: App) => {
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const save = app.weekly.savePeriodic
    jest.spyOn(app.weekly, 'savePeriodic').mockImplementation(async (...values) => (await held, save(...values)))
    return async () => {
      await act(async () => write())
      await settle()
    }
  }
  const start = async (question: string, before: () => Promise<void>, tap: string) => {
    const app = await open('/')
    await act(async () => router.push(`/add/${question}`))
    await settle()
    await before()
    const finish = hold(app)
    await press(tap)
    return { app, finish, count: notSavedToast.count() }
  }
  const cases = [
    ['weight', () => type('area.add.field', '75'), 'area.add.save'],
    ['groups', async () => undefined, 'area.add.answer.no'],
  ] as const

  it.each(cases)('%s, a second tap and Back, then refused: closed once, one toast, nothing stored', async (question, before, tap) => {
    const { app, finish, count } = await start(question, before, tap)
    await press(tap)
    await press('area.add.back')
    expect(app.path()).toBe('/')
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
    await app.sayNo()
    await finish()
    expect(app.path()).toBe('/')
    expectRefused()
    expect(notSavedToast.count()).toBe(count + 1)
    expect(await app.periodic()).toEqual([])
  })

  it.each(cases)('%s, another page on top: it stays, and the message comes with the return', async (question, before, tap) => {
    const { app, finish } = await start(question, before, tap)
    await act(async () => router.push('/area/food'))
    await settle()
    await app.sayNo()
    await finish()
    expect(app.path()).toBe('/area/food')
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
    await act(async () => router.back())
    await settle()
    expect(app.path()).toBe('/')
    expectRefused()
  })

  it('a "no" right after the save: it stays saved, without a message', async () => {
    const { app, finish } = await start('weight', () => type('area.add.field', '75'), 'area.add.save')
    await finish()
    await app.sayNo()
    await settle()
    expect(app.path()).toBe('/')
    expect(screen.queryByTestId('notSaved.toast')).toBeNull()
    expect(await app.periodic()).toMatchObject([{ answer_type: 'weight', value: 75 }])
  })
})

it('a refused weight is not saved later: not after a "yes", not after a restart', async () => {
  const app = await open('/add/weight')
  await type('area.add.field', '75')
  await app.sayNo()
  await press('area.add.save')
  expectRefused()
  await storeHealthDecision(app.db, { recordedAt: '2026-12-02T14:59:30.000Z' })
  await act(async () => {
    app.weeklyChanges.notify()
    app.readingChanges.notify()
  })
  await settle()
  await screen.unmount()
  const again = await setUpAreasToAdd({ restartOn: app.db })
  await render(<again.Providers><Text>Home</Text></again.Providers>)
  await settle()
  expect(await again.periodic()).toEqual([])
  expect(await again.readings.listReadings()).toEqual([])
})

// The app learns of the "no" itself and closes the page while the write still runs.
it('the page closes by itself during the save, then the save is refused: Home once, and the toast', async () => {
  const app = await open('/')
  await act(async () => router.push('/health-numbers/add?number=bloodPressure'))
  await settle()
  await typePressure()
  await press('healthNumbers.add.target.yes')
  let write: () => void = () => undefined
  const held = new Promise<void>((resolve) => (write = resolve))
  mockBeforeWrite = () => held
  await press('healthNumbers.add.save')
  await app.sayNo()
  await act(async () => mockTellApp())
  await settle()
  expect(app.path()).toBe('/')
  await act(async () => write())
  await settle()
  expect(app.path()).toBe('/')
  expectRefused()
  expect(await app.readings.listReadings()).toEqual([])
})

describe('all health information deleted on another phone, with its "no", while the page is open', () => {
  it.each(Object.keys(pages))('%s: nothing comes back, and nothing says "saved" or "Try again"', async (name) => {
    const { url, fill, before, save } = pages[name] ?? { url: '', save: async () => undefined }
    const app = await open(url, { fill })
    await before?.()
    await eraseHealthData(app.db, { at: 't2', serverErasePending: false })
    await app.sayNo()
    await save()
    expectRefused()
    expect(await app.readings.listReadings()).toEqual([])
    expect(await app.readings.listImportedReadings()).toEqual([])
    expect(await app.periodic()).toEqual([])
  })

  it.each([
    ['saved without a change', false, false],
    ['changed, with the agreement still counting', true, true],
  ])('a typed reading %s: Home, and nothing says "saved" or "deleted"', async (_name, isChanged, agrees) => {
    const app = await open('/health-numbers/$0', { fill: () => idOf(addPressure) })
    if (isChanged) await typePressure()
    else await press('healthNumbers.add.next')
    await eraseHealthData(app.db, { at: 't2', serverErasePending: false })
    if (!agrees) await app.sayNo()
    await press('healthNumbers.add.save')
    expect(app.path()).toBe('/')
    expect(screen.queryByTestId('home.toast.healthNumbers')).toBeNull()
    expect(await app.readings.listReadings()).toEqual([])
  })
})

it('a typed reading deleted on another phone a moment ago, saved without a change: "This reading was deleted."', async () => {
  const app = await open('/health-numbers/$0', { fill: () => idOf(addPressure) })
  await press('healthNumbers.add.next')
  await app.db.run('UPDATE health_numbers SET deleted = 1, number_type = NULL, value = NULL, value_secondary = NULL, unit = NULL, measured_on = NULL, in_target_range = NULL, source = NULL, saved_at = NULL, date_set_on = NULL')
  await press('healthNumbers.add.save')
  expect(screen.getByTestId('home.toast.healthNumbers')).toHaveTextContent(/This reading was deleted\./)
})
