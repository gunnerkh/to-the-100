import { describe, expect, it } from 'vitest'

import { mergePulledRecords, mergeRecord } from './mergeRecord'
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

  describe('ties (equal updatedAt)', () => {
    it('takes the server copy when neither is deleted', () => {
      const local = checkin({ drinks: 1, deviceId: 'phone-a' })
      const remote = checkin({ drinks: 2, deviceId: 'phone-b' })
      expect(mergeRecord(local, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
    })

    it('treats the same instant in different offsets as a tie', () => {
      const local = checkin({ updatedAt: '2026-11-28T14:00:00+04:00', deleted: true })
      const remote = checkin({ updatedAt: '2026-11-28T10:00:00Z' })
      expect(mergeRecord(local, remote, false).decision).toBe('keepLocal')
    })

    it('keeps a local delete', () => {
      const local = checkin({ deleted: true })
      expect(mergeRecord(local, checkin(), false)).toEqual({ decision: 'keepLocal', record: local })
    })

    it('takes a remote delete', () => {
      const remote = checkin({ deleted: true })
      expect(mergeRecord(checkin(), remote, false)).toEqual({ decision: 'takeRemote', record: remote })
    })
  })

  describe('deletes', () => {
    it('takes a later remote delete', () => {
      const remote = checkin({ updatedAt: '2026-11-28T11:00:00Z', deleted: true })
      expect(mergeRecord(checkin(), remote, false).record.deleted).toBe(true)
    })

    it('lets a later edit win over an earlier delete (last write wins)', () => {
      const local = checkin({ deleted: true })
      const remote = checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
    })

    it('keeps a pending local delete against a remote edit', () => {
      const local = checkin({ deleted: true })
      const remote = checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 2 })
      expect(mergeRecord(local, remote, true).record.deleted).toBe(true)
    })

    it('stores a remote tombstone for a record this device never had', () => {
      const remote = checkin({ deleted: true })
      expect(mergeRecord(undefined, remote, false)).toEqual({ decision: 'takeRemote', record: remote })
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
    const writes = mergePulledRecords(local, pulled, new Set(['c2']))
    expect(writes.map((record) => record.id)).toEqual(['c1', 'c4'])
  })

  it('merges a repeated id against the earlier copy in the same page', () => {
    const newer = checkin({ updatedAt: '2026-11-28T12:00:00Z', drinks: 3 })
    const older = checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 2 })
    expect(mergePulledRecords(new Map(), [newer, older], new Set())).toEqual([newer])
    expect(mergePulledRecords(new Map(), [older, newer], new Set())).toEqual([newer])
  })

  it('does not change the local map it is given', () => {
    const local = new Map([['c1', checkin()]])
    mergePulledRecords(local, [checkin({ updatedAt: '2026-11-28T11:00:00Z', drinks: 9 })], new Set())
    expect(local.get('c1')?.drinks).toBe(1)
  })
})
