import { act, fireEvent, screen } from '@testing-library/react-native'
import { readHealthEraseCount, type HealthNumberInput } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import ReadingRoute from './app/health-numbers/[id]'
import PastReadingsRoute from './app/health-numbers/index'
import { areasNow, newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { HealthNumbersToastHost, healthNumbersToast } from './components'
import { openOnboardingRepository } from './healthConsent'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { createPastReadingsStore } from './pastReadings'
import { createAppSync, onAnyTableChanged } from './sync'
import { openTestDatabase } from './sync/testDatabase'

// All readings and the change page while another phone changes, deletes or erases (docs/design/health-numbers.md 7 and
// 13, case 36). Two phones, each with its own database and the app's own sync; only the server is a stand-in.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

type Server = ReturnType<typeof createAccountServer>
type Phone = Awaited<ReturnType<typeof openPhone>>
// The phone whose screens are drawn.
let mockPhone: Phone
let mockReadFails: boolean

jest.mock('./onboardingServices', () => ({
  openAppPastReadingsStore: async () => mockPhone.openStore(),
  appReadingChanges: { notify: () => mockPhone.app.readingChanges.notify() },
  openAppSync: async () => ({
    healthNumbers: mockPhone.sync.healthNumbers,
    healthNumberSettings: mockPhone.sync.healthNumberSettings,
    deviceId: mockPhone.sync.deviceId,
    request: () => undefined,
    recordEvent: async () => undefined,
  }),
}))

type ServerRow = Record<string, unknown> & { id: string }
type Pushed = { op: string; record: ServerRow }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isPushed = (entry: unknown): entry is Pushed => isObject(entry) && typeof entry.op === 'string' && isObject(entry.record) && typeof entry.record.id === 'string'
const pushedRecords = (records: unknown): readonly Pushed[] => {
  if (!Array.isArray(records) || !records.every(isPushed)) throw new Error('sync_push without records')
  return records
}

// The server's `keep_tombstone`: no push changes a deleted row, and the phone gets the empty row back.
const deleteWins =
  (server: Server): RpcCaller =>
  async (fn, args) => {
    if (fn !== 'sync_push') return server.rpc(fn, args)
    const records = pushedRecords(args.p_records).map((entry) => ({ ...entry, record: server.rows(String(args.p_table)).find(({ id, deleted }) => id === entry.record.id && deleted === true) ?? entry.record }))
    return server.rpc(fn, { ...args, p_records: records })
  }

const opened: { stop: () => void }[] = []

const openPhone = async (server: Server) => {
  const app = await setUpAreasToAdd()
  const { db } = app
  const sync = await createAppSync({
    db,
    backend: { auth: createSwitchableAuth('user-1'), rpc: deleteWins(server) },
    hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(),
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId: newTestId,
    now: () => areasNow,
  })
  opened.push(sync)
  sync.onTableChanged('health_numbers', () => app.readingChanges.notify())
  // As `openAppPastReadingsStore` makes it.
  const openStore = () =>
    createPastReadingsStore(
      { ...sync.healthNumbers, listReadings: async () => (mockReadFails ? Promise.reject(new Error('disk')) : sync.healthNumbers.listReadings()) },
      {
        readHealthEraseCount: () => readHealthEraseCount(db),
        onExternalChange: (listener) => {
          const unsubscribes = [app.readingChanges.subscribe(listener), onAnyTableChanged(sync, ['health_numbers', 'health_number_settings'])(listener)]
          return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
        },
      },
    )
  const values = async () => (await sync.healthNumbers.listReadings()).map(({ value }) => value)
  return { app, db, sync, openStore, values, at: () => ({ updatedAt: areasNow.toISOString(), deviceId: sync.deviceId }) }
}

const reading: HealthNumberInput = { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-11-30', inTargetRange: 'yes', source: 'manual' }

const settle = async () => {
  for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
}
const syncPhone = async ({ sync }: Phone) => {
  await act(async () => void (await sync.syncNow()))
  await settle()
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const type = async (value: string) => void (await fireEvent.changeText(await screen.findByTestId('healthNumbers.add.top'), value))

const row = 'healthNumbers.list.reading.bloodPressure.1'
const rowLabel = (): string => {
  const label: unknown = screen.getByTestId(row).props.accessibilityLabel
  if (typeof label !== 'string') throw new Error('The row has no label')
  return label
}

// The same reading on phone A and phone B; the screens are B's, on All readings.
const start = async () => {
  const server = createAccountServer()
  const phoneA = await openPhone(server)
  const phoneB = await openPhone(server)
  const { id } = await phoneA.sync.healthNumbers.insertReading(reading, { ...phoneA.at(), newId: newTestId })
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  expect(await phoneB.values()).toEqual([128])
  mockPhone = phoneB
  const { Providers } = phoneB.app
  const view = await renderRouter(
    {
      _layout: () => (
        <Providers>
          <Stack screenOptions={{ headerShown: false }} />
          <HealthNumbersToastHost />
        </Providers>
      ),
      index: () => <Text>Home</Text>,
      'health-numbers/index': PastReadingsRoute,
      'health-numbers/[id]': ReadingRoute,
    },
    { initialUrl: '/health-numbers' },
  )
  await settle()
  expect(rowLabel()).toContain('128 over 82')
  const onServer = () => server.rows('health_numbers').map(({ value, deleted }) => ({ value, deleted }))
  return { server, phoneA, phoneB, id, onServer, path: () => view.getPathname() }
}

const change = (phone: Phone, id: string, value: number) => phone.sync.healthNumbers.updateReading(id, { ...reading, value }, phone.at())

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockReadFails = false
})
afterEach(() => {
  healthNumbersToast.dismiss()
  opened.splice(0).forEach((sync) => sync.stop())
})

describe('the same reading on two phones', () => {
  it('deleted on A while it is being changed on B: B says so, and nothing comes back on either phone (36)', async () => {
    const { phoneA, phoneB, id, path } = await start()
    await press(row)
    await type('124')
    await phoneA.sync.healthNumbers.deleteReading(id, phoneA.at())
    await phoneA.sync.syncNow()
    await syncPhone(phoneB)
    expect(path()).toBe('/health-numbers')
    expect(screen.getByText('This reading was deleted.')).toBeTruthy()
    expect(screen.queryByTestId(row)).toBeNull()
    await syncPhone(phoneA)
    expect([await phoneA.values(), await phoneB.values()]).toEqual([[], []])
  })

  it('changed on B before it hears of the delete on A: deleted on both, and gone from the open list (36)', async () => {
    const { phoneA, phoneB, id, onServer } = await start()
    await phoneA.sync.healthNumbers.deleteReading(id, phoneA.at())
    await phoneA.sync.syncNow()
    await press(row)
    await type('124')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.save')
    expect(rowLabel()).toContain('124 over 82')
    await syncPhone(phoneB)
    expect(screen.queryByTestId(row)).toBeNull()
    await syncPhone(phoneA)
    expect([await phoneA.values(), await phoneB.values()]).toEqual([[], []])
    expect(onServer()).toEqual([expect.objectContaining({ deleted: true })])
  })

  it('deleted on B before it hears of the change on A: deleted on both', async () => {
    const { phoneA, phoneB, id, onServer } = await start()
    await change(phoneA, id, 130)
    await phoneA.sync.syncNow()
    await press(row)
    await press('healthNumbers.edit.button.delete')
    await press('healthNumbers.delete.button.confirm')
    await syncPhone(phoneB)
    await syncPhone(phoneA)
    expect([await phoneA.values(), await phoneB.values()]).toEqual([[], []])
    expect(onServer()).toEqual([expect.objectContaining({ deleted: true })])
  })

  it('changed on A: the open list follows; the open change page keeps what is typed, and the last save wins', async () => {
    const { phoneA, phoneB, id } = await start()
    await change(phoneA, id, 130)
    await phoneA.sync.syncNow()
    await syncPhone(phoneB)
    expect(rowLabel()).toContain('130 over 82')

    await press(row)
    await type('124')
    await change(phoneA, id, 135)
    await phoneA.sync.syncNow()
    await syncPhone(phoneB)
    expect(screen.getByTestId('healthNumbers.add.top').props.value).toBe('124')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.save')
    await syncPhone(phoneB)
    await syncPhone(phoneA)
    expect([await phoneA.values(), await phoneB.values()]).toEqual([[124], [124]])
  })
})

describe('"Delete my health information" on the other phone', () => {
  const erase = async ({ server, phoneB }: Awaited<ReturnType<typeof start>>) => {
    server.eraseFromAnotherPhone('2026-12-02T15:00:00.000Z')
    await syncPhone(phoneB)
  }

  it('with the list open: three "Not added yet" and no value', async () => {
    const phones = await start()
    await erase(phones)
    expect(screen.getAllByText('Not added yet')).toHaveLength(3)
    expect(screen.queryByText(/128/)).toBeNull()
  })

  it('with the delete window of a changed reading open: back to the list, no value left, and nothing is sent again', async () => {
    const phones = await start()
    await press(row)
    await type('124')
    await press('healthNumbers.edit.button.delete')
    await erase(phones)
    expect(phones.path()).toBe('/health-numbers')
    expect(screen.queryByTestId('healthNumbers.delete')).toBeNull()
    expect(screen.queryByTestId('healthNumbers.edit')).toBeNull()
    expect(screen.queryByText(/128|124/)).toBeNull()
    await syncPhone(phones.phoneB)
    expect(await phones.phoneB.values()).toEqual([])
    expect(phones.onServer()).toEqual([])
  })

  it('the readings can not be read after it: the message, not the old values (RF-131)', async () => {
    const phones = await start()
    mockReadFails = true
    await erase(phones)
    expect(screen.getByTestId('healthNumbers.list.state.loadError')).toBeTruthy()
    expect(screen.queryByTestId(row)).toBeNull()
  })

  it('the same with the change page open: it closes to the list', async () => {
    const phones = await start()
    await press(row)
    mockReadFails = true
    await erase(phones)
    expect(phones.path()).toBe('/health-numbers')
    expect(screen.queryByTestId('healthNumbers.add.top')).toBeNull()
  })
})
