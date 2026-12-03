import { describe, expect, it } from 'vitest'
import { fromWireRecord, toWireRecord } from './supabaseTransport'
import { toTobaccoSyncRecord, tobaccoStoppedAgoAnswers, type TobaccoSyncRecord } from './tobacco'
import type { SyncRecord } from './types'

const meta = { id: 'c2000000-0000-0000-0000-000000000001', updatedAt: '2026-12-03T08:00:00Z', deleted: false, deviceId: 'phone-a' }

// What sync_pull sends for a finished plan (apps/backend tests/20_tobacco_quit_plan_columns).
const pulledRow = {
  id: meta.id,
  updated_at: meta.updatedAt,
  deleted: false,
  device_id: 'phone-a',
  status: 'former',
  quit_date: '2026-12-02',
  products: ['cigarettes'],
  smoking_at_home: true,
  answered_on: '2026-12-12',
  stopped_ago: null,
}

const live = (fields: Record<string, unknown>): SyncRecord => ({ ...meta, ...fields })

describe('toTobaccoSyncRecord', () => {
  it('reads a pulled row with answered_on and stopped_ago', () => {
    expect(toTobaccoSyncRecord(fromWireRecord(pulledRow))).toEqual<TobaccoSyncRecord>({
      ...meta,
      status: 'former',
      quitDate: '2026-12-02',
      products: ['cigarettes'],
      smokingAtHome: true,
      answeredOn: '2026-12-12',
      stoppedAgo: null,
    })
  })

  it('goes back to the server column names unchanged (round trip through the transport)', () => {
    const record = toTobaccoSyncRecord(fromWireRecord(pulledRow))
    expect(record).not.toBeNull()
    expect(toWireRecord(record as TobaccoSyncRecord)).toEqual(pulledRow)
  })

  it.each(tobaccoStoppedAgoAnswers)('keeps the "when did you stop" bucket %s', (stoppedAgo) => {
    expect(toTobaccoSyncRecord(live({ status: 'former', products: [], answeredOn: '2026-11-20', stoppedAgo }))?.stoppedAgo).toBe(
      stoppedAgo,
    )
  })

  it('reads a row from an older backend without the two columns as null', () => {
    const record = toTobaccoSyncRecord(live({ status: 'current', quitDate: null, products: ['vape'], smokingAtHome: false }))
    expect(record).toMatchObject({ status: 'current', answeredOn: null, stoppedAgo: null })
  })

  it('does not store a live row it cannot read', () => {
    expect(toTobaccoSyncRecord(live({ status: 'trying', products: [] }))).toBeNull()
    expect(toTobaccoSyncRecord(live({ status: null, products: [] }))).toBeNull()
    expect(toTobaccoSyncRecord(live({ status: 'former', stoppedAgo: 'lastWeek' }))).toBeNull()
    expect(toTobaccoSyncRecord(live({ status: 'former', answeredOn: '12/12/2026' }))).toBeNull()
    expect(toTobaccoSyncRecord(live({ status: 'former', quitDate: 20261202 }))).toBeNull()
  })

  it('does not store an active plan without a quit date', () => {
    expect(toTobaccoSyncRecord(live({ status: 'quitting', quitDate: null, answeredOn: '2026-12-01' }))).toBeNull()
    expect(toTobaccoSyncRecord(live({ status: 'quitting', quitDate: '2026-12-02', answeredOn: '2026-12-01' }))).toMatchObject({
      status: 'quitting',
      quitDate: '2026-12-02',
      answeredOn: '2026-12-01',
    })
  })

  it('keeps no content on a tombstone, whatever it carries (architecture 5.3.5)', () => {
    expect(
      toTobaccoSyncRecord({
        ...meta,
        deleted: true,
        status: 'former',
        quitDate: '2026-12-02',
        products: ['cigarettes'],
        smokingAtHome: true,
        answeredOn: '2026-12-12',
        stoppedAgo: 'under1',
      } as SyncRecord),
    ).toEqual<TobaccoSyncRecord>({
      ...meta,
      deleted: true,
      status: null,
      quitDate: null,
      products: [],
      smokingAtHome: null,
      answeredOn: null,
      stoppedAgo: null,
    })
  })

  it('keeps string products only, at most 10, as the server does', () => {
    const products = [...Array.from({ length: 12 }, (_, index) => `p${index}`), 7]
    expect(toTobaccoSyncRecord(live({ status: 'current', products }))?.products).toHaveLength(10)
    expect(toTobaccoSyncRecord(live({ status: 'never', products: 'cigarettes' }))?.products).toEqual([])
  })
})
