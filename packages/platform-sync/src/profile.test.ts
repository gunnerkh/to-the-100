import { describe, expect, it } from 'vitest'
import { createMemoryOutbox } from './memoryOutbox'
import { createMemorySyncClient } from './memorySyncClientTestHelper'
import { profileLanguages, profileSexes, profileSyncTable, toProfileSyncRecord, type ProfileSyncRecord } from './profile'
import { fromWireRecord, toWireRecord } from './supabaseTransport'
import type { FullPullState, PushResult, SyncCursor, SyncRecord, SyncStore, SyncTable, SyncTransport } from './types'

const meta = { id: 'f2100000-0000-0000-0000-0000000000a1', updatedAt: '2026-12-10T08:00:00Z', deleted: false, deviceId: 'phone-a' }

// What sync_pull sends for a profile (apps/backend tests/29_profile_sync).
const pulledRow = {
  id: meta.id,
  updated_at: meta.updatedAt,
  deleted: false,
  device_id: 'phone-a',
  birth_year: 1968,
  sex: 'female',
  height_cm: 164.5,
  wheelchair: true,
  typical_day: 'desk',
  region: 'AZ',
  language: 'az',
  hide_weight: false,
}

const live = (fields: Record<string, unknown>): SyncRecord => ({ ...meta, ...fields })

describe('toProfileSyncRecord (RF-89)', () => {
  it('reads a pulled row', () => {
    expect(toProfileSyncRecord(fromWireRecord(pulledRow))).toEqual<ProfileSyncRecord>({
      ...meta,
      birthYear: 1968,
      sex: 'female',
      heightCm: 164.5,
      wheelchair: true,
      typicalDay: 'desk',
      region: 'AZ',
      language: 'az',
      hideWeight: false,
    })
  })

  it('goes back to the server column names unchanged (round trip through the transport)', () => {
    const record = toProfileSyncRecord(fromWireRecord(pulledRow))
    expect(record).not.toBeNull()
    expect(toWireRecord(record as ProfileSyncRecord)).toEqual(pulledRow)
  })

  it('reads the erased wheelchair answer as unanswered (null), never "No"', () => {
    expect(toProfileSyncRecord(fromWireRecord({ ...pulledRow, wheelchair: null }))?.wheelchair).toBeNull()
    expect(toProfileSyncRecord(live({ hideWeight: false }))?.wheelchair).toBeNull()
  })

  it('reads missing fields as unanswered and a missing hide-weight flag as off', () => {
    expect(toProfileSyncRecord(live({}))).toEqual<ProfileSyncRecord>({
      ...meta,
      birthYear: null,
      sex: null,
      heightCm: null,
      wheelchair: null,
      typicalDay: null,
      region: null,
      language: null,
      hideWeight: false,
    })
  })

  it.each(profileSexes)('keeps sex %s', (sex) => {
    expect(toProfileSyncRecord(live({ sex }))?.sex).toBe(sex)
  })

  it.each(profileLanguages)('keeps language %s', (language) => {
    expect(toProfileSyncRecord(live({ language }))?.language).toBe(language)
  })

  it('keeps the edges of the server ranges', () => {
    expect(toProfileSyncRecord(live({ birthYear: 1900, heightCm: 50 }))).toMatchObject({ birthYear: 1900, heightCm: 50 })
    expect(toProfileSyncRecord(live({ birthYear: 2100, heightCm: 260 }))).toMatchObject({ birthYear: 2100, heightCm: 260 })
  })

  it('does not store a live row it cannot hold, so a later push cannot erase the server value', () => {
    expect(toProfileSyncRecord(live({ sex: 'other' }))).toBeNull()
    expect(toProfileSyncRecord(live({ language: 'ru' }))).toBeNull()
    expect(toProfileSyncRecord(live({ birthYear: 1899 }))).toBeNull()
    expect(toProfileSyncRecord(live({ birthYear: 1968.5 }))).toBeNull()
    expect(toProfileSyncRecord(live({ birthYear: '1968' }))).toBeNull()
    expect(toProfileSyncRecord(live({ heightCm: 261 }))).toBeNull()
    expect(toProfileSyncRecord(live({ heightCm: Number.NaN }))).toBeNull()
    expect(toProfileSyncRecord(live({ wheelchair: 'yes' }))).toBeNull()
    expect(toProfileSyncRecord(live({ hideWeight: 1 }))).toBeNull()
    expect(toProfileSyncRecord(live({ typicalDay: 'x'.repeat(33) }))).toBeNull()
    expect(toProfileSyncRecord(live({ region: 'x'.repeat(17) }))).toBeNull()
  })

  it('keeps no content on a tombstone, whatever it carries (architecture 5.3.5)', () => {
    expect(toProfileSyncRecord({ ...fromWireRecord(pulledRow), deleted: true, hideWeight: true } as SyncRecord)).toEqual<ProfileSyncRecord>({
      ...meta,
      deleted: true,
      birthYear: null,
      sex: null,
      heightCm: null,
      wheelchair: null,
      typicalDay: null,
      region: null,
      language: null,
      hideWeight: false,
    })
  })

  it('ignores unknown fields', () => {
    expect(toProfileSyncRecord(live({ sex: 'male', futureField: 'x' }))).not.toHaveProperty('futureField')
  })
})

// A one-table stand-in for the server's profile rules (pgTAP 29): one live row per user (an insert under a new id is
// adopted into it and comes back in `rekeyed`), the server stamps updatedAt, and a push whose health epoch is behind
// the latest erase cannot set wheelchair (`keep_erased_wheelchair`: the stored value is kept and sent back).
const createProfileServer = (live: ProfileSyncRecord) => {
  const state = { row: live, erasedEpoch: 0, tick: 0 }
  const stamp = () => new Date(Date.UTC(2026, 11, 10, 12, 0, (state.tick += 1))).toISOString()
  const pushWithEpoch =
    (epoch: number): SyncTransport['push'] =>
    async (_table, changes) => {
      const result: { accepted: SyncRecord[]; rejected: PushResult['rejected'][number][]; dropped: string[]; rekeyed: { fromId: string; record: SyncRecord }[] } =
        { accepted: [], rejected: [], dropped: [], rekeyed: [] }
      for (const { record } of changes) {
        const sent = record as ProfileSyncRecord
        const wheelchair = sent.wheelchair !== null && epoch < state.erasedEpoch ? state.row.wheelchair : sent.wheelchair
        state.row = { ...sent, id: state.row.id, wheelchair, updatedAt: stamp() }
        if (sent.id === state.row.id) result.accepted.push(state.row)
        else result.rekeyed.push({ fromId: sent.id, record: state.row })
      }
      return result
    }
  const erase = () => {
    state.erasedEpoch += 1
    state.row = { ...state.row, wheelchair: null, updatedAt: stamp() }
  }
  return { state, pushWithEpoch, erase }
}

// putRecords maps through toProfileSyncRecord and leaves out nulls, as the app's localSyncTable does
// (apps/mobile src/sync/syncAdapters.ts:175).
const createPhone = () => {
  const rows = new Map<string, SyncRecord>()
  const store: SyncStore = {
    getRecords: async (_table, ids) => new Map(ids.flatMap((id) => (rows.has(id) ? [[id, rows.get(id) as SyncRecord] as const] : []))),
    putRecords: async (_table, records) => {
      for (const record of records) {
        const readable = toProfileSyncRecord(record)
        if (readable) rows.set(readable.id, readable)
      }
    },
    markDeleted: async () => {},
    removeRecords: async (_table, ids) => ids.forEach((id) => rows.delete(id)),
    getCursor: async () => null as SyncCursor | null,
    setCursor: async () => {},
    listIds: async () => [...rows.keys()],
    getFullPull: async () => null as FullPullState | null,
    setFullPull: async () => {},
  }
  return { rows, store, outbox: createMemoryOutbox() }
}

const noPull: SyncTransport['pull'] = async (_table, cursor) => ({ records: [], nextCursor: cursor, hasMore: false, cursorExpired: false })

describe('profile through the sync client (RF-89, server half pgTAP 29)', () => {
  const accountProfile: ProfileSyncRecord = {
    ...meta,
    birthYear: 1968,
    sex: 'female',
    heightCm: 164.5,
    wheelchair: true,
    typicalDay: 'desk',
    region: 'AZ',
    language: 'az',
    hideWeight: false,
  }
  const table: SyncTable = profileSyncTable

  it('a second phone\'s own profile is adopted into the account\'s one live row', async () => {
    const server = createProfileServer(accountProfile)
    const phoneB = createPhone()
    const own = { ...accountProfile, id: 'f2100000-0000-0000-0000-0000000000b1', deviceId: 'phone-b', typicalDay: 'onFeet' }
    phoneB.rows.set(own.id, own)
    await phoneB.outbox.enqueue(table, own, 'insert')

    const client = createMemorySyncClient({ transport: { push: server.pushWithEpoch(0), pull: noPull }, outbox: phoneB.outbox, store: phoneB.store, pullTables: [] })
    expect(await client.sync()).toMatchObject({ status: 'complete', rekeyed: [{ table, id: own.id }] })

    expect([...phoneB.rows.keys()]).toEqual([meta.id])
    expect(await phoneB.outbox.size()).toBe(0)
  })

  it('a phone that has not seen the erase gets the stored answer (unanswered) back and keeps it', async () => {
    const server = createProfileServer(accountProfile)
    server.erase()
    const phoneB = createPhone()
    const stale = { ...accountProfile, heightCm: 166, deviceId: 'phone-b' }
    phoneB.rows.set(stale.id, stale)
    await phoneB.outbox.enqueue(table, stale, 'update')

    const client = createMemorySyncClient({ transport: { push: server.pushWithEpoch(0), pull: noPull }, outbox: phoneB.outbox, store: phoneB.store, pullTables: [] })
    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 1 })

    expect(server.state.row).toMatchObject({ wheelchair: null, heightCm: 166 })
    expect(phoneB.rows.get(meta.id)).toMatchObject({ wheelchair: null, heightCm: 166 })
    expect(await phoneB.outbox.size()).toBe(0)
  })

  it('a pulled row the phone cannot read is not stored: the local profile is unchanged (Malik, #272)', async () => {
    const phone = createPhone()
    phone.rows.set(accountProfile.id, accountProfile)
    const newerServerRow = { ...accountProfile, sex: 'other', heightCm: 170, updatedAt: '2026-12-11T08:00:00Z' }
    const pull: SyncTransport['pull'] = async () => ({ records: [newerServerRow], nextCursor: 'c1', hasMore: false, cursorExpired: false })
    const push: SyncTransport['push'] = async () => ({ accepted: [], rejected: [], dropped: [], rekeyed: [] })

    const client = createMemorySyncClient({ transport: { push, pull }, outbox: phone.outbox, store: phone.store, pullTables: [table] })
    expect(await client.sync()).toMatchObject({ status: 'complete' })

    expect(phone.rows.get(accountProfile.id)).toEqual(accountProfile)
    expect(await phone.outbox.size()).toBe(0)
  })

  it('with the current epoch the person can answer again', async () => {
    const server = createProfileServer(accountProfile)
    server.erase()
    const phoneA = createPhone()
    const answered = { ...accountProfile, wheelchair: false }
    phoneA.rows.set(answered.id, answered)
    await phoneA.outbox.enqueue(table, answered, 'update')

    const client = createMemorySyncClient({ transport: { push: server.pushWithEpoch(1), pull: noPull }, outbox: phoneA.outbox, store: phoneA.store, pullTables: [] })
    await client.sync()

    expect(server.state.row.wheelchair).toBe(false)
    expect(phoneA.rows.get(meta.id)).toMatchObject({ wheelchair: false })
  })
})
