import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { mergePulledRecords, mergePushedRecords, mergeRecord } from './mergeRecord'
import { SyncError } from './SyncError'
import type { SyncRecord } from './types'

type CheckinFields = { drinks: number }

const checkin = (overrides: Partial<SyncRecord<CheckinFields>> = {}): SyncRecord<CheckinFields> => ({
  id: 'c1',
  updatedAt: '2026-11-28T10:00:00.000000+00:00',
  deleted: false,
  deviceId: 'phone-a',
  drinks: 1,
  ...overrides,
})

describe('mergeRecord', () => {
  it('takes the remote record when there is no local copy', () => {
    const remote = checkin()
    expect(mergeRecord(undefined, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
  })

  it('takes the remote record when it was written later', () => {
    const local = checkin({ drinks: 1 })
    const remote = checkin({ updatedAt: '2026-11-28T10:00:01+00:00', drinks: 2, deviceId: 'phone-b' })
    expect(mergeRecord(local, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
  })

  it('keeps the local record when the remote copy is older (a stale page or an echo)', () => {
    const local = checkin({ updatedAt: '2026-11-28T10:00:05Z', drinks: 3 })
    const remote = checkin({ updatedAt: '2026-11-28T10:00:01Z', drinks: 2 })
    expect(mergeRecord(local, remote, false)).toEqual({ decision: 'keepLocal', record: local })
  })

  it('keeps a local change that is not pushed yet, even against a newer remote write', () => {
    // The pending change reaches the server after the remote one, so it is the last write.
    const local = checkin({ updatedAt: '2020-01-01T00:00:00Z', drinks: 4 })
    const remote = checkin({ updatedAt: '2026-11-28T12:00:00Z', drinks: 2 })
    expect(mergeRecord(local, remote, true).decision).toBe('keepLocal')
  })

  it('takes the server copy on a tie when neither is deleted', () => {
    const local = checkin({ drinks: 1, deviceId: 'phone-a' })
    const remote = checkin({ drinks: 2, deviceId: 'phone-b' })
    expect(mergeRecord(local, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
  })

  describe('delete wins', () => {
    it('takes a remote tombstone over a pending local edit', () => {
      const local = checkin({ updatedAt: '2099-01-01T00:00:00Z', drinks: 4 })
      const remote = checkin({ updatedAt: '2026-11-28T09:00:00Z', deleted: true })
      expect(mergeRecord(local, remote, true)).toEqual({ decision: 'takeRemote', record: remote })
    })

    it('takes a remote tombstone even when it is older than the local copy', () => {
      const local = checkin({ updatedAt: '2026-11-28T12:00:00Z' })
      const remote = checkin({ updatedAt: '2026-11-28T09:00:00Z', deleted: true })
      expect(mergeRecord(local, remote, false).decision).toBe('takeRemote')
    })

    it('keeps a local tombstone against a later remote edit', () => {
      const local = checkin({ deleted: true })
      const remote = checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, false)).toEqual({ decision: 'keepLocal', record: local })
    })

    it('keeps a pending local delete against a remote edit', () => {
      const local = checkin({ deleted: true })
      const remote = checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, true).record.deleted).toBe(true)
    })

    it('takes the remote copy when both are deleted', () => {
      const local = checkin({ deleted: true, deviceId: 'phone-a' })
      const remote = checkin({ updatedAt: '2026-11-28T09:00:00Z', deleted: true, deviceId: 'phone-b' })
      expect(mergeRecord(local, remote, true)).toEqual({ decision: 'takeRemote', record: remote })
    })

    it('stores a remote tombstone for a record this device never had', () => {
      const remote = checkin({ deleted: true })
      expect(mergeRecord(undefined, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
    })

    it('never undeletes a record, whatever the times and pending state (property)', async () => {
      const instant = fc
        .integer({ min: Date.parse('2020-01-01T00:00:00Z'), max: Date.parse('2030-01-01T00:00:00Z') })
        .map((ms) => new Date(ms).toISOString())
      const copy = fc.record({ updatedAt: instant, deleted: fc.boolean(), drinks: fc.integer({ min: 0, max: 3 }) })
      await fc.assert(
        fc.property(fc.option(copy, { nil: undefined }), copy, fc.boolean(), (localFields, remoteFields, pending) => {
          const local = localFields ? checkin(localFields) : undefined
          const { record } = mergeRecord(local, checkin(remoteFields), pending)
          if (local?.deleted || remoteFields.deleted) expect(record.deleted).toBe(true)
        }),
      )
    })
  })

  describe('clock skew', () => {
    it.each([
      ['far ahead', '2099-01-01T00:00:00Z'],
      ['far behind', '1970-01-01T00:00:00Z'],
      ['not even valid', 'not a time'],
    ])('never compares the provisional phone clock of a pending change (%s)', (_label, updatedAt) => {
      const local = checkin({ updatedAt, drinks: 4 })
      const remote = checkin({ updatedAt: '2026-11-28T12:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, true)).toEqual({ decision: 'keepLocal', record: local })
    })

    it('compares instants, not strings, across time zone offsets', () => {
      // 13:30 in Baku (+04:00) is 09:30 UTC, earlier than 10:00 UTC, though the string sorts later.
      const local = checkin({ updatedAt: '2026-11-28T13:30:00+04:00' })
      const remote = checkin({ updatedAt: '2026-11-28T10:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, false).decision).toBe('takeRemote')
    })

    it('treats the same instant in different offsets as a tie (server copy wins)', () => {
      const local = checkin({ updatedAt: '2026-11-28T14:00:00+04:00' })
      const remote = checkin({ updatedAt: '2026-11-28T10:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, false).decision).toBe('takeRemote')
    })

    it('accepts the short +HH and +HHMM offsets Postgres can send', () => {
      const local = checkin({ updatedAt: '2026-11-28T19:00:00+09' })
      const remote = checkin({ updatedAt: '2026-11-28T10:00:00.5+0000' })
      expect(mergeRecord(local, remote, false).decision).toBe('takeRemote')
    })

    it('orders writes that differ only in microseconds', () => {
      const local = checkin({ updatedAt: '2026-11-28T10:00:00.123456+00:00' })
      const remote = checkin({ updatedAt: '2026-11-28T10:00:00.123457+00:00', drinks: 2 })
      expect(mergeRecord(local, remote, false).decision).toBe('takeRemote')
      expect(mergeRecord(remote, local, false).decision).toBe('keepLocal')
    })

    it.each([
      ['no offset', '2026-11-28T10:00:00'],
      ['date only', '2026-11-28'],
      ['not a date', 'yesterday'],
      ['impossible time', '2026-11-28T25:00:00Z'],
    ])('rejects an updatedAt with %s', (_label, updatedAt) => {
      const remote = checkin({ updatedAt })
      expect(() => mergeRecord(checkin(), remote, false)).toThrow(SyncError)
      expect(() => mergeRecord(undefined, remote, false)).toThrow(
        expect.objectContaining({ code: 'invalidTimestamp' }),
      )
    })
  })

  it('refuses to merge two different records', () => {
    expect(() => mergeRecord(checkin({ id: 'c1' }), checkin({ id: 'c2' }), false)).toThrow(
      expect.objectContaining({ code: 'idMismatch' }),
    )
  })
})

describe('mergePulledRecords', () => {
  it('returns only the records the device must write', () => {
    const local = new Map([
      ['c1', checkin({ id: 'c1', updatedAt: '2026-11-28T10:00:00Z' })],
      ['c2', checkin({ id: 'c2', updatedAt: '2026-11-28T10:00:00Z' })],
      ['c3', checkin({ id: 'c3', updatedAt: '2026-11-28T12:00:00Z' })],
    ])
    const pulled = [
      checkin({ id: 'c1', updatedAt: '2026-11-28T11:00:00Z', drinks: 2 }),
      checkin({ id: 'c2', updatedAt: '2026-11-28T11:00:00Z', drinks: 2 }),
      checkin({ id: 'c3', updatedAt: '2026-11-28T11:00:00Z', drinks: 2 }),
      checkin({ id: 'c4', updatedAt: '2026-11-28T11:00:00Z', drinks: 2 }),
    ]
    const { writes, discardPendingIds } = mergePulledRecords(local, pulled, new Set(['c2']))
    expect(writes.map((record) => record.id)).toEqual(['c1', 'c4'])
    expect(discardPendingIds).toEqual([])
  })

  it('reports a pending local edit that lost to a pulled tombstone', () => {
    const local = new Map([['c1', checkin({ drinks: 3 })]])
    const tombstone = checkin({ updatedAt: '2026-11-28T09:00:00Z', deleted: true })
    expect(mergePulledRecords(local, [tombstone], new Set(['c1']))).toEqual({
      writes: [tombstone],
      discardPendingIds: ['c1'],
    })
  })

  it('merges a repeated id against the earlier copy in the same page', () => {
    const newer = checkin({ updatedAt: '2026-11-28T12:00:00Z', drinks: 3 })
    const older = checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 2 })
    expect(mergePulledRecords(new Map(), [newer, older], new Set()).writes).toEqual([newer])
    expect(mergePulledRecords(new Map(), [older, newer], new Set()).writes).toEqual([newer])
  })

  it('does not change the local map it is given', () => {
    const local = new Map([['c1', checkin()]])
    mergePulledRecords(local, [checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 9 })], new Set())
    expect(local.get('c1')?.drinks).toBe(1)
  })

  it('never undeletes a record across any sequence of pulled pages (property)', async () => {
    const minute = fc.integer({ min: 0, max: 59 }).map((m) => `2026-11-28T10:${String(m).padStart(2, '0')}:00Z`)
    const copy = fc.record({ id: fc.constantFrom('c1', 'c2'), updatedAt: minute, deleted: fc.boolean() })
    const pages = fc.array(fc.array(copy, { maxLength: 4 }), { maxLength: 5 })
    await fc.assert(
      fc.property(pages, fc.subarray(['c1', 'c2']), (pulledPages, pending) => {
        const local = new Map<string, SyncRecord<CheckinFields>>()
        const pendingIds = new Set(pending)
        const everDeleted = new Set<string>()
        for (const page of pulledPages) {
          const records = page.map((fields) => checkin(fields))
          for (const record of records) if (record.deleted) everDeleted.add(record.id)
          const { writes, discardPendingIds } = mergePulledRecords(local, records, pendingIds)
          for (const record of writes) local.set(record.id, record)
          for (const id of discardPendingIds) pendingIds.delete(id)
        }
        for (const id of everDeleted) expect(local.get(id)?.deleted).toBe(true)
      }),
    )
  })
})

describe('mergePushedRecords', () => {
  it('writes the server copy of records with no newer local change', () => {
    const stored = checkin({ updatedAt: '2026-11-28T12:00:00.123456Z' })
    expect(mergePushedRecords([stored], new Set())).toEqual({ writes: [stored], discardPendingIds: [] })
  })

  it('keeps a newer local edit made while the push was in flight', () => {
    expect(mergePushedRecords([checkin()], new Set(['c1']))).toEqual({ writes: [], discardPendingIds: [] })
  })

  it('writes a returned tombstone and discards the pending edit (delete wins)', () => {
    const tombstone = checkin({ deleted: true })
    expect(mergePushedRecords([tombstone], new Set(['c1']))).toEqual({
      writes: [tombstone],
      discardPendingIds: ['c1'],
    })
  })

  it('rejects a server copy without a valid server time', () => {
    expect(() => mergePushedRecords([checkin({ updatedAt: '2026-11-28T10:00:00' })], new Set())).toThrow(
      expect.objectContaining({ code: 'invalidTimestamp' }),
    )
  })
})
