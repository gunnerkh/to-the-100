import { SyncError } from './SyncError'
import type { Outbox, OutboxEntry, OutboxKey, SyncOperation, SyncTable } from './types'
import type { UnsyncedCountSource } from './unsyncedChanges'

const keyOf = ({ table, id }: OutboxKey): string => `${table}\u0000${id}`

/**
 * In-memory outbox: the reference implementation of the `Outbox` contract, used in tests. It is
 * lost when the app closes, so the app needs a persistent one (encrypted SQLite) before sync ships.
 */
export const createMemoryOutbox = (): Outbox & UnsyncedCountSource => {
  // A Map keeps insertion order. Re-enqueueing deletes and re-inserts, so order is "oldest edit first".
  const entries = new Map<string, OutboxEntry>()
  let nextSequence = 1

  const waiting = (): OutboxEntry[] => [...entries.values()].filter((entry) => !entry.parked)

  const enqueue: Outbox['enqueue'] = async (table, record, operation) => {
    const key = keyOf({ table, id: record.id })
    // A record that was never pushed must still be inserted, however often it is edited first.
    const waitingInsert = entries.get(key)?.operation === 'insert'
    entries.delete(key)
    entries.set(key, {
      table,
      id: record.id,
      record,
      operation: waitingInsert ? 'insert' : operation,
      sequence: nextSequence,
      rejections: 0,
      parked: false,
      originalStamp: null,
    })
    nextSequence += 1
  }

  const peek: Outbox['peek'] = async (limit) => {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new SyncError('invalidLimit', `Outbox peek limit must be a positive integer, got ${limit}.`)
    }
    return waiting().slice(0, limit)
  }

  const acknowledge: Outbox['acknowledge'] = async (acknowledged) => {
    for (const pushed of acknowledged) {
      const key = keyOf(pushed)
      const waiting = entries.get(key)
      if (!waiting) continue
      if (waiting.sequence === pushed.sequence) {
        entries.delete(key)
      } else if (pushed.operation === 'insert' && waiting.originalStamp === null) {
        // Edited while its insert was in flight: the server has the record now.
        entries.set(key, { ...waiting, operation: 'update' })
      }
    }
  }

  const discard: Outbox['discard'] = async (keys) => {
    for (const key of keys) entries.delete(keyOf(key))
  }

  const recordRejection: Outbox['recordRejection'] = async (versions) => {
    const counted: OutboxEntry[] = []
    for (const version of versions) {
      const entry = entries.get(keyOf(version))
      if (entry?.sequence !== version.sequence) continue
      const updated = { ...entry, rejections: entry.rejections + 1 }
      entries.set(keyOf(version), updated)
      counted.push(updated)
    }
    return counted
  }

  const park: Outbox['park'] = async (keys) => {
    for (const key of keys) {
      const entry = entries.get(keyOf(key))
      if (entry) entries.set(keyOf(key), { ...entry, parked: true })
    }
  }

  const unparkAll: Outbox['unparkAll'] = async () => {
    for (const [key, entry] of entries) {
      if (entry.parked) entries.set(key, { ...entry, parked: false, rejections: 0 })
    }
  }

  const pendingIds: Outbox['pendingIds'] = async (table: SyncTable, operation?: SyncOperation) =>
    new Set(
      [...entries.values()]
        .filter((entry) => entry.table === table && (operation === undefined || entry.operation === operation))
        .map((entry) => entry.id),
    )

  const size: Outbox['size'] = async () => waiting().length

  const unsyncedCounts: UnsyncedCountSource['unsyncedCounts'] = async () => {
    const counted = [...entries.values()].filter((entry) => entry.table !== 'events')
    const parked = counted.filter((entry) => entry.parked).length
    return { waiting: counted.length - parked, parked }
  }

  return { enqueue, peek, acknowledge, discard, recordRejection, park, unparkAll, pendingIds, size, unsyncedCounts }
}
