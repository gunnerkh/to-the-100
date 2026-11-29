import {
  checkInSyncTable,
  type CheckInRepository,
  type CheckInSyncRecord,
  type SyncOutboxEntry,
  type SyncOutboxRepository,
  type SyncStateRepository,
} from '@tothe100/platform-storage'
import { syncTables, type Outbox, type OutboxEntry, type SyncRecord, type SyncStore, type SyncTable } from '@tothe100/platform-sync'

// platform-storage keeps the SQL, platform-sync the rules; platform packages cannot import each other, so the
// app joins them here.

const knownTables: ReadonlySet<string> = new Set(syncTables)

const isSyncTable = (table: string): table is SyncTable => knownTables.has(table)

const toOutboxEntry = (entry: SyncOutboxEntry): OutboxEntry[] =>
  // A table this app version does not know stays queued but is never pushed.
  isSyncTable(entry.table) ? [{ ...entry, table: entry.table }] : []

export const createOutboxAdapter = (repository: SyncOutboxRepository): Outbox => ({
  enqueue: (table, record, operation) => repository.enqueue(table, { ...record }, operation),
  peek: async (limit) => (await repository.peek(limit)).flatMap(toOutboxEntry),
  acknowledge: (entries) => repository.acknowledge(entries),
  discard: (keys) => repository.discard(keys),
  recordRejection: async (versions) => (await repository.recordRejection(versions)).flatMap(toOutboxEntry),
  park: (keys) => repository.park(keys),
  unparkAll: () => repository.unparkAll(),
  pendingIds: (table, operation) => repository.pendingIds(table, operation),
  size: () => repository.size(),
})

const stringOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null)
const numberOrNull = (value: unknown): number | null => (typeof value === 'number' ? value : null)
const booleanOrNull = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null)
const listOrNull = (value: unknown): string[] | null =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null

/** A check-in as it came from the server (or the merge) to the local wire shape. Unknown fields are ignored. */
export const toCheckInSyncRecord = (record: SyncRecord): CheckInSyncRecord => {
  const fields: Record<string, unknown> = record
  return {
    id: record.id,
    updatedAt: record.updatedAt,
    deleted: record.deleted,
    deviceId: record.deviceId,
    day: stringOrNull(fields.day) ?? '',
    mood: numberOrNull(fields.mood),
    moodTags: listOrNull(fields.moodTags),
    rested: numberOrNull(fields.rested),
    drinks: numberOrNull(fields.drinks),
    smokeFree: booleanOrNull(fields.smokeFree),
    goodGroups: listOrNull(fields.goodGroups),
    limitAnswer: booleanOrNull(fields.limitAnswer),
    limitGroups: listOrNull(fields.limitGroups),
    extras: listOrNull(fields.extras),
  }
}

export type SyncStoreAdapterOptions = {
  checkIns: CheckInRepository
  state: SyncStateRepository
  /** Called after pulled or pushed records were written, so screens can reload. */
  onCheckInsWritten?: () => void
}

const cursorKey = (table: SyncTable) => `cursor.${table}`
const fullPullKey = (table: SyncTable) => `fullPull.${table}`

/**
 * The local copies for platform-sync. Only `checkins` has a local table so far; other tables have no
 * copies (reads are empty, writes are ignored), so they must not be in the pull list yet.
 */
export const createSyncStoreAdapter = ({ checkIns, state, onCheckInsWritten }: SyncStoreAdapterOptions): SyncStore => {
  const isCheckIns = (table: SyncTable) => table === checkInSyncTable

  return {
    getRecords: async (table, ids) => (isCheckIns(table) ? checkIns.getSyncRecords(ids) : new Map()),
    putRecords: async (table, records) => {
      if (!isCheckIns(table) || records.length === 0) return
      await checkIns.putSyncRecords(records.map(toCheckInSyncRecord).filter((record) => record.day !== ''))
      onCheckInsWritten?.()
    },
    markDeleted: async (table, ids) => {
      if (!isCheckIns(table) || ids.length === 0) return
      await checkIns.markDeleted(ids)
      onCheckInsWritten?.()
    },
    removeRecords: async (table, ids) => {
      if (isCheckIns(table)) await checkIns.removeRecords(ids)
    },
    getCursor: (table) => state.get(cursorKey(table)),
    setCursor: (table, cursor) => state.set(cursorKey(table), cursor),
    listIds: async (table) => (isCheckIns(table) ? checkIns.listIds() : []),
    getFullPull: async (table) => {
      const raw = await state.get(fullPullKey(table))
      return raw === null ? null : { seenIds: JSON.parse(raw) as string[] }
    },
    setFullPull: (table, fullPull) => state.set(fullPullKey(table), fullPull === null ? null : JSON.stringify(fullPull.seenIds)),
  }
}
