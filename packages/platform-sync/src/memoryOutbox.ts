import { SyncError } from './SyncError'
import type { Outbox, OutboxEntry, OutboxKey, SyncTable } from './types'

const keyOf = ({ table, id }: OutboxKey): string => `${table}\u0000${id}`

/**
 * In-memory outbox: the reference implementation of the `Outbox` contract, used in tests. It is
 * lost when the app closes, so the app needs a persistent one (encrypted SQLite) before sync ships.
 */
export const createMemoryOutbox = (): Outbox => {
  // A Map keeps insertion order. Re-enqueueing deletes and re-inserts, so order is "oldest edit first".
  const entries = new Map<string, OutboxEntry>()
  let nextSequence = 1

  const enqueue: Outbox['enqueue'] = async (table, record) => {
    const key = keyOf({ table, id: record.id })
    entries.delete(key)
    entries.set(key, { table, id: record.id, record, sequence: nextSequence, attempts: 0 })
    nextSequence += 1
  }

  const peek: Outbox['peek'] = async (limit) => {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new SyncError('invalidLimit', `Outbox peek limit must be a positive integer, got ${limit}.`)
    }
    return [...entries.values()].slice(0, limit)
  }

  const acknowledge: Outbox['acknowledge'] = async (acknowledged) => {
    for (const entry of acknowledged) {
      const key = keyOf(entry)
      if (entries.get(key)?.sequence === entry.sequence) entries.delete(key)
    }
  }

  const recordFailure: Outbox['recordFailure'] = async (keys) => {
    for (const key of keys) {
      const entry = entries.get(keyOf(key))
      if (entry) entries.set(keyOf(key), { ...entry, attempts: entry.attempts + 1 })
    }
  }

  const pendingIds: Outbox['pendingIds'] = async (table: SyncTable) =>
    new Set([...entries.values()].filter((entry) => entry.table === table).map((entry) => entry.id))

  const size: Outbox['size'] = async () => entries.size

  return { enqueue, peek, acknowledge, recordFailure, pendingIds, size }
}
