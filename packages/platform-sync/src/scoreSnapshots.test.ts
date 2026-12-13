import { describe, expect, it } from 'vitest'
import { defaultPullTables, syncTables } from './consts/syncTables'
import { scoreSnapshotsSyncTable, toScoreSnapshotSyncRecord } from './scoreSnapshots'
import { fromWireRecord, toWireRecord } from './supabaseTransport'
import type { SyncRecord } from './types'

const live = (fields: Record<string, unknown> = {}): SyncRecord =>
  ({
    id: 'ss-1',
    updatedAt: '2026-12-15T20:00:00.000Z',
    deleted: false,
    deviceId: 'device-1',
    day: '2026-12-15',
    score: 64,
    measuredCount: 7,
    configVersion: 'v1',
    pillarFractions: { smokeFree: 1, healthNumbers: 0.5, sleep: 0 },
    ...fields,
  }) as SyncRecord

describe('score_snapshots wire record (RF-23)', () => {
  it('is a synced table, pushed and pulled by default', () => {
    expect(syncTables).toContain(scoreSnapshotsSyncTable)
    expect(defaultPullTables).toContain(scoreSnapshotsSyncTable)
  })

  it('maps to the server columns and back; pillar ids inside the fractions keep their camelCase', () => {
    const record = toScoreSnapshotSyncRecord(live())
    const wire = toWireRecord(record as SyncRecord)
    expect(wire).toEqual({
      id: 'ss-1',
      updated_at: '2026-12-15T20:00:00.000Z',
      deleted: false,
      device_id: 'device-1',
      day: '2026-12-15',
      score: 64,
      measured_count: 7,
      config_version: 'v1',
      pillar_fractions: { smokeFree: 1, healthNumbers: 0.5, sleep: 0 },
    })
    expect(toScoreSnapshotSyncRecord(fromWireRecord(wire))).toEqual(record)
  })

  it('keeps only the day on a tombstone, whatever it carries (architecture 5.3.5)', () => {
    expect(toScoreSnapshotSyncRecord(live({ deleted: true }))).toEqual({
      id: 'ss-1',
      updatedAt: '2026-12-15T20:00:00.000Z',
      deleted: true,
      deviceId: 'device-1',
      day: '2026-12-15',
      score: null,
      measuredCount: null,
      configVersion: null,
      pillarFractions: {},
    })
  })

  it.each([
    ['no day', { day: undefined }],
    ['a day that is not a date', { day: '2026-02-30' }],
    ['a live row without a score', { score: null }],
    ['a score above 100', { score: 101 }],
    ['a score that is not a whole number', { score: 64.5 }],
    ['a measured count above 11', { measuredCount: 12 }],
    ['no config version', { configVersion: null }],
    ['a config version longer than 16 characters', { configVersion: 'v'.repeat(17) }],
    ['fractions that are not an object', { pillarFractions: [0.5] }],
    ['an unknown pillar (a newer app)', { pillarFractions: { sleep: 0.5, stress: 0.2 } }],
    ['a fraction above 1', { pillarFractions: { sleep: 1.5 } }],
    ['a fraction that is a string', { pillarFractions: { sleep: '0.5' } }],
  ])('does not store a row with %s', (_, fields) => {
    expect(toScoreSnapshotSyncRecord(live(fields))).toBeNull()
  })

  it('accepts empty fractions and ignores unknown fields', () => {
    expect(toScoreSnapshotSyncRecord(live({ pillarFractions: {}, somethingNew: 1 }))).toMatchObject({ pillarFractions: {} })
    expect(toScoreSnapshotSyncRecord(live({ somethingNew: 1 }))).not.toHaveProperty('somethingNew')
  })
})
