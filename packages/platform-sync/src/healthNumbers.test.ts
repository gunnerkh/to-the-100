import { describe, expect, it } from 'vitest'
import { defaultPullTables, syncTables } from './consts/syncTables'
import {
  toHealthNumberSettingsSyncRecord,
  toHealthNumberSyncRecord,
  type HealthNumberSettingsSyncRecord,
  type HealthNumberSyncRecord,
} from './healthNumbers'
import { fromWireRecord, toWireRecord } from './supabaseTransport'
import type { SyncRecord } from './types'

const meta = { id: 'e2300000-0000-0000-0000-000000000001', updatedAt: '2026-12-05T09:00:00Z', deleted: false, deviceId: 'phone-a' }

// What sync_pull sends for a reading (apps/backend tests/23_health_numbers_pull): numeric(6,2) arrives as a number.
const pulledReading = {
  id: meta.id,
  updated_at: meta.updatedAt,
  deleted: false,
  device_id: 'phone-a',
  number_type: 'blood_pressure',
  value: 128,
  value_secondary: 82,
  unit: 'mmHg',
  measured_on: '2026-12-01',
  in_target_range: 'not_sure',
  source: 'manual',
  saved_at: '2026-12-05T09:00:00+00:00',
  date_set_on: '2026-12-04',
}

const pulledSettings = {
  id: 'e2300000-0000-0000-0000-000000000011',
  updated_at: meta.updatedAt,
  deleted: false,
  device_id: 'phone-a',
  blood_sugar_left_out: true,
  blood_sugar_left_out_on: '2026-12-05',
  glucose_unit: 'mg/dL',
  hba1c_unit: null,
  cholesterol_unit: null,
}

const reading = (fields: Record<string, unknown>): SyncRecord => ({ ...fromWireRecord(pulledReading), ...fields })
const settings = (fields: Record<string, unknown>): SyncRecord => ({ ...fromWireRecord(pulledSettings), ...fields })

describe('health numbers in the sync tables (RF-20)', () => {
  it('both tables are synced and pulled by default', () => {
    expect(syncTables).toContain('health_numbers')
    expect(syncTables).toContain('health_number_settings')
    expect(defaultPullTables).toContain('health_numbers')
    expect(defaultPullTables).toContain('health_number_settings')
  })
})

describe('toHealthNumberSyncRecord', () => {
  it('reads a pulled blood pressure reading as entered', () => {
    expect(toHealthNumberSyncRecord(fromWireRecord(pulledReading))).toEqual<HealthNumberSyncRecord>({
      ...meta,
      numberType: 'blood_pressure',
      value: 128,
      valueSecondary: 82,
      unit: 'mmHg',
      measuredOn: '2026-12-01',
      inTargetRange: 'not_sure',
      source: 'manual',
      savedAt: '2026-12-05T09:00:00.000Z',
      dateSetOn: '2026-12-04',
    })
  })

  it.each([[null], [undefined], ['2026-13-01'], [20261204]])('keeps a reading whose date-set day is %s, without the day (RF-238)', (dateSetOn) => {
    expect(toHealthNumberSyncRecord(reading({ dateSetOn }))).toMatchObject({ value: 128, dateSetOn: null })
  })

  it('normalises the save time: +00:00 comes out as Z', () => {
    expect(toHealthNumberSyncRecord(reading({ savedAt: '2026-12-05T11:00:00+02:00' }))?.savedAt).toBe('2026-12-05T09:00:00.000Z')
    expect(toHealthNumberSyncRecord(reading({ savedAt: '2026-12-05T09:00:00+00:00' }))?.savedAt).toBe('2026-12-05T09:00:00.000Z')
  })

  it('round-trips to the server column names, with no user_id and nothing converted', () => {
    const record = toHealthNumberSyncRecord(fromWireRecord(pulledReading))
    expect(record).not.toBeNull()
    expect(toWireRecord(record as HealthNumberSyncRecord)).toEqual({ ...pulledReading, saved_at: '2026-12-05T09:00:00.000Z' })
  })

  it('keeps a reading in its own unit: 97 mg/dL stays 97 mg/dL, 6.1 percent stays 6.1 percent', () => {
    expect(toHealthNumberSyncRecord(reading({ numberType: 'fasting_glucose', value: 97, valueSecondary: null, unit: 'mg/dL' }))).toMatchObject({
      value: 97,
      unit: 'mg/dL',
    })
    expect(toHealthNumberSyncRecord(reading({ numberType: 'hba1c', value: 6.1, valueSecondary: null, unit: 'percent' }))).toMatchObject({
      value: 6.1,
      unit: 'percent',
    })
  })

  it('keeps a lab photo reading', () => {
    expect(toHealthNumberSyncRecord(reading({ source: 'lab_photo' }))).toMatchObject({ source: 'lab_photo', savedAt: '2026-12-05T09:00:00.000Z' })
  })

  it.each([
    ['an unknown type', { numberType: 'triglycerides' }],
    ['an unknown unit', { unit: 'mg' }],
    ['a unit of another type', { numberType: 'hba1c', valueSecondary: null, unit: 'mmHg' }],
    ['an old source', { source: 'voice' }],
    ['no target answer', { inTargetRange: null }],
    ['an unknown target answer', { inTargetRange: 'maybe' }],
    ['no value', { value: null }],
    ['a zero value', { value: 0 }],
    ['a value as text', { value: '128' }],
    ['blood pressure without a diastolic', { valueSecondary: null }],
    ['a diastolic not below the systolic', { valueSecondary: 128 }],
    ['a diastolic on another type', { numberType: 'fasting_glucose', unit: 'mmol/L', value: 5.4, valueSecondary: 3 }],
    ['a malformed date', { measuredOn: '2026-13-01' }],
    ['no date', { measuredOn: null }],
    ['no save time (RF-72)', { savedAt: null }],
    ['an unreadable save time (RF-72)', { savedAt: 'not a time' }],
    ['a save time that is not text (RF-72)', { savedAt: 42 }],
  ])('drops a live reading with %s', (_case, fields) => {
    expect(toHealthNumberSyncRecord(reading(fields))).toBeNull()
  })

  it('keeps no content of a tombstone, whatever it carries', () => {
    expect(toHealthNumberSyncRecord(reading({ deleted: true }))).toEqual<HealthNumberSyncRecord>({
      ...meta,
      deleted: true,
      numberType: null,
      value: null,
      valueSecondary: null,
      unit: null,
      measuredOn: null,
      inTargetRange: null,
      source: null,
      savedAt: null,
      dateSetOn: null,
    })
  })
})

describe('toHealthNumberSettingsSyncRecord', () => {
  it('reads the flag with its date and the remembered units', () => {
    expect(toHealthNumberSettingsSyncRecord(fromWireRecord(pulledSettings))).toEqual<HealthNumberSettingsSyncRecord>({
      id: pulledSettings.id,
      updatedAt: meta.updatedAt,
      deleted: false,
      deviceId: 'phone-a',
      bloodSugarLeftOut: true,
      bloodSugarLeftOutOn: '2026-12-05',
      glucoseUnit: 'mg/dL',
      hba1cUnit: null,
      cholesterolUnit: null,
    })
  })

  it('round-trips to the server column names; there is no reason field (ruling 9)', () => {
    const record = toHealthNumberSettingsSyncRecord(fromWireRecord(pulledSettings))
    expect(toWireRecord(record as HealthNumberSettingsSyncRecord)).toEqual(pulledSettings)
    expect(toHealthNumberSettingsSyncRecord(settings({ reason: 'anything' }))).not.toHaveProperty('reason')
  })

  it('reads an unknown remembered unit as the market default, and keeps the flag', () => {
    expect(toHealthNumberSettingsSyncRecord(settings({ glucoseUnit: 'mmol/mol', hba1cUnit: 'mmHg' }))).toMatchObject({
      bloodSugarLeftOut: true,
      glucoseUnit: null,
      hba1cUnit: null,
    })
  })

  it.each([
    ['no flag', { bloodSugarLeftOut: null }],
    ['the flag as text', { bloodSugarLeftOut: 'true' }],
    ['left out without a date', { bloodSugarLeftOutOn: null }],
    ['a date while counted', { bloodSugarLeftOut: false }],
    ['a malformed date', { bloodSugarLeftOutOn: '05/12/2026' }],
  ])('drops a live row with %s', (_case, fields) => {
    expect(toHealthNumberSettingsSyncRecord(settings(fields))).toBeNull()
  })

  it('keeps no content of a tombstone', () => {
    expect(toHealthNumberSettingsSyncRecord(settings({ deleted: true }))).toMatchObject({
      deleted: true,
      bloodSugarLeftOut: null,
      bloodSugarLeftOutOn: null,
      glucoseUnit: null,
      hba1cUnit: null,
      cholesterolUnit: null,
    })
  })
})
