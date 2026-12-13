import { defaultHealthNumberSettings, type HealthNumberInput, type HealthNumberRecord } from '@tothe100/platform-storage'
import { createHealthNumberEntryServices, type HealthNumberEntryDependencies } from './healthNumberServices'

jest.mock('./onboardingServices', () => ({ openAppSync: jest.fn() }))
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }))

// The entry's storage services (architecture 5.3.7; design rule 8: the event carries no fields).
const reading: HealthNumberInput = {
  numberType: 'blood_pressure',
  value: 128,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn: '2026-11-30',
  inTargetRange: 'yes',
  source: 'manual',
}

const record = (input: Partial<HealthNumberRecord>): HealthNumberRecord => ({ ...reading, id: 'r', savedAt: 't', updatedAt: 't', ...input })

const setUp = (rows: HealthNumberRecord[] = []) => {
  const calls = { inserts: [] as unknown[], settings: [] as unknown[], events: [] as string[], saved: 0, urls: [] as string[] }
  const dependencies: HealthNumberEntryDependencies = {
    readings: {
      listReadings: async () => rows,
      insertReading: async (input, options) => {
        calls.inserts.push([input, options.updatedAt, options.deviceId])
        return record(input)
      },
    },
    settings: {
      getSettings: async () => defaultHealthNumberSettings,
      saveSettings: async (change) => {
        calls.settings.push(change)
        return defaultHealthNumberSettings
      },
    },
    now: () => new Date('2026-11-30T14:00:00.000Z'),
    newId: () => 'new',
    deviceId: 'device',
    onSaved: () => {
      calls.saved += 1
    },
    recordEvent: (name) => calls.events.push(name),
    openUrl: async (url) => {
      calls.urls.push(url)
    },
  }
  return { services: createHealthNumberEntryServices(dependencies), calls }
}

describe('createHealthNumberEntryServices', () => {
  it('saves the reading, then records `reading_saved` with no fields and asks sync for a pass', async () => {
    const { services, calls } = setUp()
    await services.saveReading(reading)
    expect(calls.inserts).toEqual([[reading, '2026-11-30T14:00:00.000Z', 'device']])
    expect(calls.events).toEqual(['reading_saved'])
    expect(calls.saved).toBe(1)
  })

  it('a failed write rejects and records no event', async () => {
    const events: string[] = []
    const failing = createHealthNumberEntryServices({
      readings: { listReadings: async () => [], insertReading: async () => Promise.reject(new Error('disk')) },
      settings: { getSettings: async () => defaultHealthNumberSettings, saveSettings: async () => defaultHealthNumberSettings },
      now: () => new Date(),
      newId: () => 'x',
      recordEvent: (name) => events.push(name),
      openUrl: async () => undefined,
    })
    await expect(failing.saveReading(reading)).rejects.toThrow('disk')
    expect(events).toEqual([])
  })

  it('the last type per number is the newest reading of that number', async () => {
    const { services } = setUp([
      record({ id: 'a', numberType: 'fasting_glucose', unit: 'mmol/L', valueSecondary: null }),
      record({ id: 'b', numberType: 'hba1c', unit: 'percent', valueSecondary: null }),
      record({ id: 'c', numberType: 'ldl_cholesterol', unit: 'mmol/L', valueSecondary: null }),
    ])
    expect(await services.loadPreferences()).toEqual({
      settings: defaultHealthNumberSettings,
      lastTypes: { bloodSugar: 'fasting_glucose', cholesterol: 'ldl_cholesterol' },
    })
  })

  it('remembers a unit and opens the dialler with a tel: link', async () => {
    const { services, calls } = setUp()
    await services.rememberUnit({ hba1cUnit: 'mmol/mol' })
    await services.openDialler('112')
    expect(calls.settings).toEqual([{ hba1cUnit: 'mmol/mol' }])
    expect(calls.urls).toEqual(['tel:112'])
  })
})
