import { defaultHealthNumberSettings, type HealthNumberInput, type HealthNumberRecord, type ImportedReadingRecord } from '@tothe100/platform-storage'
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

const record = (input: Partial<HealthNumberRecord>): HealthNumberRecord => ({ ...reading, id: 'r', savedAt: 't', dateSetOn: null, updatedAt: 't', ...input })

const imported: ImportedReadingRecord = { id: 'imported', numberType: 'blood_pressure', source: 'health', numbers: { value: 131, valueSecondary: 84 }, measuredOn: '2026-11-30', measuredAt: '2026-11-30T08:40:00.000Z', inTargetRange: 'yes', savedAt: 't', updatedAt: 't' }

const setUp = (rows: HealthNumberRecord[] = [], { stored = defaultHealthNumberSettings, at = '2026-11-30T14:00:00.000Z' } = {}) => {
  const calls = { inserts: [] as unknown[], updates: [] as unknown[], deletes: [] as unknown[], settings: [] as unknown[], events: [] as string[], saved: 0, urls: [] as string[] }
  const dependencies: HealthNumberEntryDependencies = {
    readings: {
      listReadings: async () => rows,
      insertReading: async (input, options) => {
        calls.inserts.push([input, options.updatedAt, options.deviceId])
        return record(input)
      },
      updateReading: async (id, input, options) => {
        calls.updates.push([id, input, options.updatedAt, options.deviceId])
        return rows.some((row) => row.id === id) ? record({ ...input, id }) : null
      },
      answerImported: async (id, answer, options) => {
        calls.updates.push([id, answer, options.updatedAt, options.deviceId])
        return id === 'imported' ? imported : null
      },
      deleteReading: async (id, options) => {
        calls.deletes.push([id, options.updatedAt, options.deviceId])
      },
    },
    settings: {
      getSettings: async () => stored,
      saveSettings: async (change) => {
        calls.settings.push(change)
        return defaultHealthNumberSettings
      },
    },
    now: () => new Date(at),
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

  it('a change or a delete asks for a pass, also when the reading is gone, and records no event', async () => {
    const { services, calls } = setUp([record({ id: 'a' })])
    expect(await services.changeReading('a', reading)).toBe(true)
    expect(await services.changeReading('gone', reading)).toBe(false)
    await services.deleteReading('a')
    expect(calls.updates).toEqual([
      ['a', reading, '2026-11-30T14:00:00.000Z', 'device'],
      ['gone', reading, '2026-11-30T14:00:00.000Z', 'device'],
    ])
    expect(calls.deletes).toEqual([['a', '2026-11-30T14:00:00.000Z', 'device']])
    expect(calls.saved).toBe(3)
    expect(calls.events).toEqual([])
  })

  it('the answer for one from the health app asks for a pass, says whether it was saved, and records no event', async () => {
    const { services, calls } = setUp()
    expect(await services.answerImported('imported', 'yes')).toBe(true)
    expect(await services.answerImported('gone', 'no')).toBe(false)
    expect(calls.updates).toEqual([
      ['imported', 'yes', '2026-11-30T14:00:00.000Z', 'device'],
      ['gone', 'no', '2026-11-30T14:00:00.000Z', 'device'],
    ])
    expect(calls.saved).toBe(2)
    expect(calls.events).toEqual([])
  })

  it('a failed write rejects and records no event', async () => {
    const events: string[] = []
    const failing = createHealthNumberEntryServices({
      readings: {
        listReadings: async () => [],
        insertReading: async () => Promise.reject(new Error('disk')),
        updateReading: async () => null,
        answerImported: async () => null,
        deleteReading: async () => undefined,
      },
      settings: { getSettings: async () => defaultHealthNumberSettings, saveSettings: async () => defaultHealthNumberSettings },
      now: () => new Date(),
      newId: () => 'x',
      recordEvent: (name) => events.push(name),
      openUrl: async () => undefined,
    })
    await expect(failing.saveReading(reading)).rejects.toThrow('disk')
    expect(events).toEqual([])
  })

  it('blood sugar left out has the check-in day it is chosen on; counted again has none', async () => {
    // 01:30 at night: still the check-in day before.
    const night = setUp([], { at: new Date(2026, 11, 1, 1, 30).toISOString() })
    await night.services.leaveOutBloodSugar(true)
    expect(night.calls.settings).toEqual([{ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-11-30' }])
    const leftOut = setUp([], { stored: { ...defaultHealthNumberSettings, bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-11-02' } })
    await leftOut.services.leaveOutBloodSugar(false)
    expect(leftOut.calls.settings).toEqual([{ bloodSugarLeftOut: false }])
    expect([night.calls.saved, leftOut.calls.saved, leftOut.calls.events]).toEqual([1, 1, []])
  })

  it('left out already, on another phone: its first day stays, and the screen reads again', async () => {
    const { services, calls } = setUp([], { stored: { ...defaultHealthNumberSettings, bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-11-02' } })
    await services.leaveOutBloodSugar(true)
    expect(calls.settings).toEqual([])
    expect(calls.saved).toBe(1)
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
