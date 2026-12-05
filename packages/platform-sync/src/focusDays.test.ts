import { describe, expect, it } from 'vitest'
import { defaultPullTables, syncTables } from './consts/syncTables'
import { focusDaysSyncTable, toFocusDaySyncRecord } from './focusDays'
import { fromWireRecord, toWireRecord } from './supabaseTransport'
import type { SyncRecord } from './types'

const live = (fields: Record<string, unknown> = {}): SyncRecord =>
  ({
    id: 'fd-1',
    updatedAt: '2026-12-03T19:00:00.000Z',
    deleted: false,
    deviceId: 'device-1',
    weekStart: '2026-12-01',
    day: '2026-12-02',
    action: 'activity.walkAfterDinner',
    source: 'tap',
    markedOn: '2026-12-03',
    ...fields,
  }) as SyncRecord

describe('focus_days wire record (architecture 5.3.6)', () => {
  it('is a synced table, pushed and pulled by default', () => {
    expect(syncTables).toContain(focusDaysSyncTable)
    expect(defaultPullTables).toContain(focusDaysSyncTable)
  })

  it('maps to the server columns and back', () => {
    const record = toFocusDaySyncRecord(live())
    expect(record).not.toBeNull()
    const wire = toWireRecord(record as SyncRecord)
    expect(wire).toEqual({
      id: 'fd-1',
      updated_at: '2026-12-03T19:00:00.000Z',
      deleted: false,
      device_id: 'device-1',
      week_start: '2026-12-01',
      day: '2026-12-02',
      action: 'activity.walkAfterDinner',
      source: 'tap',
      marked_on: '2026-12-03',
    })
    expect(toFocusDaySyncRecord(fromWireRecord({ ...wire, user_id: 'someone' }))).toEqual(record)
  })

  it('keeps a valid tap (the day or the next day) and an automatic row (its own day)', () => {
    expect(toFocusDaySyncRecord(live({ markedOn: '2026-12-02' }))).toMatchObject({ source: 'tap', markedOn: '2026-12-02' })
    expect(toFocusDaySyncRecord(live({ source: 'automatic', markedOn: '2026-12-02' }))).toMatchObject({ source: 'automatic' })
    expect(toFocusDaySyncRecord(live({ day: '2026-12-10', markedOn: '2026-12-10' }))).not.toBeNull()
  })

  it.each([
    ['an unknown source', { source: 'watch' }],
    ['a missing day', { day: undefined }],
    ['a null action', { action: null }],
    ['an empty action', { action: '' }],
    ['an action over 64 characters', { action: 'a'.repeat(65) }],
    ['a day before the week', { day: '2026-11-30', markedOn: '2026-11-30' }],
    ['a day 10 days after the week start', { day: '2026-12-11', markedOn: '2026-12-11' }],
    ['a tap marked two days later', { markedOn: '2026-12-04' }],
    ['a tap marked before its day', { markedOn: '2026-12-01' }],
    ['an automatic row marked the next day', { source: 'automatic' }],
    ['a date that is not YYYY-MM-DD', { day: '02/12/2026' }],
    ['a date that does not exist', { weekStart: '2026-02-30' }],
  ])('drops a live row with %s (the phone table would refuse it)', (_case, fields) => {
    expect(toFocusDaySyncRecord(live(fields))).toBeNull()
  })

  it('returns a tombstone with no content, whatever it carries', () => {
    expect(toFocusDaySyncRecord(live({ deleted: true, source: 'watch' }))).toEqual({
      id: 'fd-1',
      updatedAt: '2026-12-03T19:00:00.000Z',
      deleted: true,
      deviceId: 'device-1',
      weekStart: null,
      day: null,
      action: null,
      source: null,
      markedOn: null,
    })
  })

  it('ignores unknown fields', () => {
    expect(toFocusDaySyncRecord(live({ steps: 9000 }))).not.toHaveProperty('steps')
  })
})
