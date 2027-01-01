import { checkInDayFor } from '@tothe100/core-scoring'
import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData } from './healthErase'
import { createHealthNumberSettingsRepository, defaultHealthNumberSettings } from './healthNumberSettingsRepository'
import { createHealthNumbersRepository, type HealthNumberInput, type HealthNumberRowSyncRecord } from './healthNumbersRepository'
import { runMigrations } from './runMigrations'
import { followServerRestore } from './serverRestore'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { RecordChangeHook, SqlDatabase } from './types'

// Architecture 5.3.7 (RF-20): the health number repositories queue every change for sync in the same transaction,
// keep a reading as entered, and the settings row is one live row.

let db: SqlDatabase
let ids = 0
const at = '2026-12-05T09:00:00.000Z'
const later = '2026-12-05T10:00:00.000Z'
const options = (updatedAt = at) => ({ updatedAt, newId: () => `hn-${(ids += 1)}`, deviceId: 'device-1' })

const bloodPressure: HealthNumberInput = {
  numberType: 'blood_pressure',
  value: 128,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn: '2026-12-01',
  inTargetRange: 'yes',
  source: 'manual',
}

const glucose: HealthNumberInput = {
  numberType: 'fasting_glucose',
  value: 97,
  valueSecondary: null,
  unit: 'mg/dL',
  measuredOn: '2026-11-20',
  inTargetRange: 'not_sure',
  source: 'lab_photo',
}

// Without the health agreement, which goes again too after a restore of the server.
const outbox = async () => (await createSyncOutboxRepository(db).peek(100)).filter(({ table }) => table !== 'consents')
// As if the queued changes reached the server: a later change is then queued as an update, not folded into the insert.
const pushed = () => db.run('DELETE FROM sync_outbox')

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('createHealthNumbersRepository', () => {
  it('stores a reading as entered and queues its insert in the wire shape', async () => {
    const readings = createHealthNumbersRepository(db)
    const stored = await readings.insertReading(glucose, options())
    expect(stored).toEqual({ ...glucose, id: 'hn-1', savedAt: at, dateSetOn: checkInDayFor(new Date(at)), updatedAt: at })
    expect(await readings.listReadings()).toEqual([stored])
    expect(await outbox()).toMatchObject([
      {
        table: 'health_numbers',
        id: 'hn-1',
        operation: 'insert',
        record: {
          id: 'hn-1',
          updatedAt: at,
          deleted: false,
          deviceId: 'device-1',
          numberType: 'fasting_glucose',
          value: 97,
          valueSecondary: null,
          unit: 'mg/dL',
          measuredOn: '2026-11-20',
          inTargetRange: 'not_sure',
          source: 'lab_photo',
          savedAt: at,
        },
      },
    ])
  })

  it('refuses a unit of another type and queues nothing', async () => {
    const readings = createHealthNumbersRepository(db)
    await expect(readings.insertReading({ ...glucose, numberType: 'hba1c' }, options())).rejects.toThrow(/CHECK/)
    expect(await outbox()).toEqual([])
    expect(await readings.listReadings()).toEqual([])
  })

  it('lists one number or all, newest measurement first', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(glucose, options())
    await readings.insertReading(bloodPressure, options())
    await readings.insertReading({ ...bloodPressure, value: 135, valueSecondary: 85, measuredOn: '2026-12-03' }, options())
    expect((await readings.listReadings()).map(({ id }) => id)).toEqual(['hn-3', 'hn-2', 'hn-1'])
    expect((await readings.listReadings('fasting_glucose')).map(({ id }) => id)).toEqual(['hn-1'])
  })

  it('orders same-day readings by save time, then by id, so every phone shows one order', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(bloodPressure, options(at))
    await readings.insertReading({ ...bloodPressure, value: 131 }, options(later))
    await readings.insertReading({ ...bloodPressure, value: 133 }, options(at))
    expect((await readings.listReadings()).map(({ id }) => id)).toEqual(['hn-2', 'hn-3', 'hn-1'])
  })

  it('an edit keeps the first save time and queues an update', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(bloodPressure, options())
    await pushed()
    const edited = await readings.updateReading('hn-1', { ...bloodPressure, value: 130 }, { updatedAt: later, deviceId: 'device-2' })
    expect(edited).toMatchObject({ value: 130, savedAt: at, updatedAt: later })
    const entries = await outbox()
    expect(entries.at(-1)).toMatchObject({ operation: 'update', record: { value: 130, savedAt: at, deviceId: 'device-2' } })
  })

  it('an edit of an unknown or deleted reading changes and queues nothing', async () => {
    const readings = createHealthNumbersRepository(db)
    expect(await readings.updateReading('nope', bloodPressure, { updatedAt: later })).toBeNull()
    await readings.insertReading(bloodPressure, options())
    await readings.deleteReading('hn-1', { updatedAt: later })
    const before = (await outbox()).length
    expect(await readings.updateReading('hn-1', bloodPressure, { updatedAt: later })).toBeNull()
    expect(await outbox()).toHaveLength(before)
  })

  it('a delete says whether there was something to delete', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(bloodPressure, options())
    expect(await readings.deleteReading('hn-1', { updatedAt: later })).toBe(true)
    const before = await outbox()
    expect(await readings.deleteReading('hn-1', { updatedAt: later })).toBe(false)
    expect(await readings.deleteReading('nope', { updatedAt: later })).toBe(false)
    expect(await outbox()).toEqual(before)
  })

  it('a delete is a tombstone that keeps no content, queued as an update', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(bloodPressure, options())
    await pushed()
    await readings.deleteReading('hn-1', { updatedAt: later })
    expect(await readings.listReadings()).toEqual([])
    const [tombstone] = (await readings.getSyncRecords(['hn-1'])).values()
    expect(tombstone).toEqual<HealthNumberRowSyncRecord>({
      id: 'hn-1',
      updatedAt: later,
      deleted: true,
      deviceId: 'device-1',
      numberType: null,
      value: null,
      valueSecondary: null,
      unit: null,
      measuredOn: null,
      inTargetRange: null,
      source: null,
      savedAt: null,
      measuredAt: null,
    })
    expect((await outbox()).at(-1)).toMatchObject({ operation: 'update', record: { deleted: true, value: null } })
  })

  it('stores a pulled reading without queueing it, and its tombstone over it', async () => {
    const readings = createHealthNumbersRepository(db)
    const pulled: HealthNumberRowSyncRecord = {
      id: 'server-1',
      updatedAt: at,
      deleted: false,
      deviceId: 'phone-b',
      ...glucose,
      savedAt: at,
      measuredAt: null,
    }
    await readings.putSyncRecords([pulled])
    expect(await readings.listReadings()).toMatchObject([{ id: 'server-1', value: 97, unit: 'mg/dL' }])
    await readings.putSyncRecords([{ ...pulled, updatedAt: later, deleted: true, numberType: null, value: null, unit: null, measuredOn: null, inTargetRange: null, source: null, savedAt: null }])
    expect(await readings.listReadings()).toEqual([])
    expect(await outbox()).toEqual([])
  })

  it('runs the change hook inside the write', async () => {
    const changes: string[] = []
    const onRecordChanged: RecordChangeHook = async (_tx, { table, operation }) => {
      changes.push(`${table}:${operation}`)
    }
    const readings = createHealthNumbersRepository(db, { onRecordChanged })
    await readings.insertReading(bloodPressure, options())
    await readings.deleteReading('hn-1', { updatedAt: later })
    expect(changes).toEqual(['health_numbers:insert', 'health_numbers:update'])
  })
})

describe('the check-in day a reading got its date (RF-238)', () => {
  // Local time on 7 December: until 04:00 it is still check-in day 6 December.
  const local = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString()
  const newDate = { ...bloodPressure, measuredOn: '2026-12-07' }
  const dayOf = async (id = 'hn-1') => (await createHealthNumbersRepository(db).listReadings()).find((reading) => reading.id === id)?.dateSetOn
  const queued = async () => (await outbox()).at(-1)?.record

  it('is set at the save', async () => {
    const readings = createHealthNumbersRepository(db)
    expect(await readings.insertReading(newDate, options(local(7, 1)))).toMatchObject({ dateSetOn: '2026-12-06' })
    expect(await queued()).toMatchObject({ dateSetOn: '2026-12-06' })
    expect(await readings.insertReading(newDate, options(local(7, 14)))).toMatchObject({ dateSetOn: '2026-12-07' })
  })

  it('is set again when the date changes, and kept by every other edit', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(bloodPressure, options(local(1, 9)))
    await pushed()
    expect(await readings.updateReading('hn-1', newDate, { updatedAt: local(7, 1) })).toMatchObject({ dateSetOn: '2026-12-06' })
    expect(await queued()).toMatchObject({ measuredOn: '2026-12-07', dateSetOn: '2026-12-06' })
    expect(await readings.updateReading('hn-1', { ...newDate, value: 131, inTargetRange: 'no' }, { updatedAt: local(7, 14) })).toMatchObject({ value: 131, dateSetOn: '2026-12-06' })
    expect(await queued()).toMatchObject({ value: 131, dateSetOn: '2026-12-06' })
    expect(await readings.updateReading('hn-1', { ...newDate, measuredOn: '2026-12-05' }, { updatedAt: local(8, 14) })).toMatchObject({ dateSetOn: '2026-12-08' })
  })

  it('an older reading has none: an edit adds none and names none to the server, a new date sets it', async () => {
    const readings = createHealthNumbersRepository(db)
    const old: HealthNumberRowSyncRecord = { id: 'old', updatedAt: at, deleted: false, deviceId: null, ...bloodPressure, savedAt: at, measuredAt: null }
    await readings.putSyncRecords([old])
    expect(await readings.updateReading('old', { ...bloodPressure, value: 131 }, { updatedAt: local(7, 1) })).toMatchObject({ dateSetOn: null })
    expect(await queued()).not.toHaveProperty('dateSetOn')
    await readings.updateReading('old', newDate, { updatedAt: local(7, 1) })
    expect(await queued()).toMatchObject({ dateSetOn: '2026-12-06' })
  })

  it("the server's row brings its day, or takes it away", async () => {
    const readings = createHealthNumbersRepository(db)
    const row: HealthNumberRowSyncRecord = { id: 'hn-1', updatedAt: at, deleted: false, deviceId: null, ...newDate, savedAt: at, measuredAt: null, dateSetOn: '2026-12-06' }
    await readings.putSyncRecords([row])
    expect(await dayOf()).toBe('2026-12-06')
    await readings.putSyncRecords([{ ...row, measuredOn: '2026-12-01', dateSetOn: null }])
    expect(await dayOf()).toBeNull()
  })

  it('goes along when the reading is sent again after the server was restored (5.3.12)', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.putSyncRecords([
      { id: 'lost', updatedAt: '2026-12-07T13:00:00.000001+00:00', deleted: false, deviceId: null, ...newDate, savedAt: at, measuredAt: null, dateSetOn: '2026-12-06' },
      { id: 'lost-old', updatedAt: '2026-12-07T13:00:01.000001+00:00', deleted: false, deviceId: null, ...bloodPressure, savedAt: at, measuredAt: null },
    ])
    expect(await followServerRestore(db, { current: 'r1', restores: [{ id: 'r1', since: '2026-12-06T00:00:00.000000+00:00' }] })).toBe(true)
    const records = (await outbox()).map(({ record }) => record)
    expect(records).toMatchObject([{ id: 'lost', dateSetOn: '2026-12-06' }, { id: 'lost-old' }])
    expect(records[1]).not.toHaveProperty('dateSetOn')
  })

  it('is in the export, and a delete or the health erase leaves none', async () => {
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(newDate, options(local(7, 1)))
    await readings.insertReading(newDate, options(local(7, 1)))
    expect((await exportLocalData(db)).health_numbers).toMatchObject([{ date_set_on: '2026-12-06' }, { date_set_on: '2026-12-06' }])
    await readings.deleteReading('hn-1', { updatedAt: later })
    expect(await db.getFirst("SELECT date_set_on FROM health_numbers WHERE id = 'hn-1'")).toEqual({ date_set_on: null })
    await eraseHealthData(db, { at: later, serverErasePending: false })
    expect(await db.getAll('SELECT * FROM health_numbers')).toEqual([])
    expect(await outbox()).toEqual([])
  })
})

describe('createHealthNumberSettingsRepository', () => {
  it('reads the defaults without creating a row', async () => {
    const settings = createHealthNumberSettingsRepository(db)
    expect(await settings.getSettings()).toEqual(defaultHealthNumberSettings)
    expect(await settings.listIds()).toEqual([])
  })

  it('makes the row on the first change and queues an insert; a later change updates the same row', async () => {
    const settings = createHealthNumberSettingsRepository(db)
    await settings.saveSettings({ glucoseUnit: 'mg/dL' }, options())
    expect(await settings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' }, options(later))).toEqual({
      ...defaultHealthNumberSettings,
      glucoseUnit: 'mg/dL',
      bloodSugarLeftOut: true,
      bloodSugarLeftOutOn: '2026-12-05',
    })
    expect(await settings.listIds()).toEqual(['hn-1'])
    // Not pushed yet, so the change stays one insert with the latest content.
    expect((await outbox()).map(({ operation, record }) => [operation, record])).toEqual([
      [
        'insert',
        {
          id: 'hn-1',
          updatedAt: later,
          deleted: false,
          deviceId: 'device-1',
          bloodSugarLeftOut: true,
          bloodSugarLeftOutOn: '2026-12-05',
          glucoseUnit: 'mg/dL',
        },
      ],
    ])
  })

  it('counting blood sugar again clears the date; there is no reason to store', async () => {
    const settings = createHealthNumberSettingsRepository(db)
    await settings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' }, options())
    expect(await settings.saveSettings({ bloodSugarLeftOut: false }, options(later))).toMatchObject({
      bloodSugarLeftOut: false,
      bloodSugarLeftOutOn: null,
    })
    const columns = await db.getAll<{ name: string }>('PRAGMA table_info(health_number_settings)')
    expect(columns.map(({ name }) => name).filter((name) => name.includes('reason'))).toEqual([])
  })

  it('a change that changes nothing writes and queues nothing', async () => {
    const settings = createHealthNumberSettingsRepository(db)
    await settings.saveSettings({ bloodSugarLeftOut: false }, options())
    expect(await settings.listIds()).toEqual([])
    await settings.saveSettings({ hba1cUnit: 'percent' }, options())
    const before = await outbox()
    await settings.saveSettings({ hba1cUnit: 'percent' }, options(later))
    expect(await outbox()).toEqual(before)
  })

  it('left out already: the first day stays, and nothing is written or queued', async () => {
    const settings = createHealthNumberSettingsRepository(db)
    await settings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-04' }, options())
    const before = await outbox()
    expect(await settings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' }, options(later))).toMatchObject({ bloodSugarLeftOutOn: '2026-12-04' })
    expect(await settings.getSettings()).toMatchObject({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-04' })
    expect(await outbox()).toEqual(before)
  })

  // RF-251: an old value of another field would undo a newer choice made on another phone.
  describe('only the changed fields are sent', () => {
    const syncFields = { id: 'hn-1', updatedAt: later, deleted: false, deviceId: 'device-1' }
    const leaveOut = { bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' } as const
    const waiting = async () => (await outbox()).map(({ operation, record }) => ({ operation, record }))

    it('the flag goes with its date, also when it is cleared', async () => {
      const settings = createHealthNumberSettingsRepository(db)
      await settings.saveSettings(leaveOut, options())
      await pushed()
      await settings.saveSettings({ bloodSugarLeftOut: false }, options(later))
      expect(await waiting()).toEqual([{ operation: 'update', record: { ...syncFields, bloodSugarLeftOut: false, bloodSugarLeftOutOn: null } }])
    })

    it('what still waits goes along, and the first row stays an insert', async () => {
      const settings = createHealthNumberSettingsRepository(db)
      await settings.saveSettings({ glucoseUnit: 'mg/dL' }, options())
      await settings.saveSettings(leaveOut, options(later))
      expect(await waiting()).toEqual([{ operation: 'insert', record: { ...syncFields, ...leaveOut, glucoseUnit: 'mg/dL' } }])
    })

    it('sync reads the same fields while a change waits, and the whole row after it', async () => {
      const settings = createHealthNumberSettingsRepository(db)
      await settings.saveSettings({ glucoseUnit: 'mg/dL' }, options(later))
      expect((await settings.getSyncRecords(['hn-1'])).get('hn-1')).toEqual((await outbox())[0]?.record)
      await pushed()
      expect((await settings.getSyncRecords(['hn-1'])).get('hn-1')).toEqual({ ...syncFields, ...defaultHealthNumberSettings, glucoseUnit: 'mg/dL' })
    })

    it('after a restore of the server the whole row goes, also when a change waited', async () => {
      const settings = createHealthNumberSettingsRepository(db)
      const restore = (id: string) => followServerRestore(db, { current: id, restores: [{ id, since: '2026-12-01T00:00:00.000000+00:00' }] })
      await settings.saveSettings(leaveOut, options())
      await pushed()
      await settings.saveSettings({ glucoseUnit: 'mg/dL' }, options(later))
      const whole = { ...syncFields, ...defaultHealthNumberSettings, ...leaveOut, glucoseUnit: 'mg/dL' }
      expect(await restore('r1')).toBe(true)
      expect(await waiting()).toEqual([{ operation: 'insert', record: whole }])
      await pushed()
      expect(await restore('r2')).toBe(true)
      expect(await waiting()).toEqual([{ operation: 'insert', record: whole }])
    })
  })

  it('a pulled row from another phone replaces the local one that has nothing unpushed', async () => {
    const settings = createHealthNumberSettingsRepository(db)
    await db.run(
      "INSERT INTO health_number_settings (id, blood_sugar_left_out, updated_at) VALUES ('local', 0, '2026-12-01T00:00:00.000Z')",
    )
    await settings.putSyncRecords([
      {
        id: 'server',
        updatedAt: at,
        deleted: false,
        deviceId: 'phone-b',
        bloodSugarLeftOut: true,
        bloodSugarLeftOutOn: '2026-12-04',
        glucoseUnit: null,
        hba1cUnit: 'mmol/mol',
        cholesterolUnit: null,
      },
    ])
    expect(await settings.getSettings()).toEqual({ ...defaultHealthNumberSettings, bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-04', hba1cUnit: 'mmol/mol' })
    expect(await outbox()).toEqual([])
  })
})

describe('health numbers in the export and the health erase', () => {
  it('the export has the live reading and the settings; the erase removes both with their outbox entries', async () => {
    const readings = createHealthNumbersRepository(db)
    const settings = createHealthNumberSettingsRepository(db)
    await readings.insertReading(glucose, options())
    await readings.insertReading(bloodPressure, options())
    await readings.deleteReading('hn-2', { updatedAt: later })
    await settings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' }, options())

    const exported = await exportLocalData(db)
    expect(exported.health_numbers).toMatchObject([{ id: 'hn-1', value: 97, unit: 'mg/dL', source: 'lab_photo', saved_at: at }])
    expect(exported.health_number_settings).toMatchObject([{ blood_sugar_left_out: 1, blood_sugar_left_out_on: '2026-12-05' }])

    await eraseHealthData(db, { at: later, serverErasePending: false })
    expect(await readings.listIds()).toEqual([])
    expect(await settings.listIds()).toEqual([])
    expect((await outbox()).filter(({ table }) => table.startsWith('health_number'))).toEqual([])
  })
})
