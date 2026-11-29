import { SyncError } from './SyncError'
import type { MergeOutcome, MergeResult, SyncRecord } from './types'

// Merge rules (architecture 5.3.1), in order:
// 1. No local copy: take the remote one.
// 2. Delete wins: if either copy is deleted, the deleted copy wins. A pulled tombstone beats an
//    unpushed local edit; if both are deleted, take the remote one. A deleted record is never
//    brought back (the server enforces the same with its tombstone trigger).
// 3. The local copy has an unpushed change: keep it. It is pushed next and the server stamps it
//    later than anything already there.
// 4. Otherwise the later `updatedAt` wins; on a tie the server copy wins.
// Only server times are compared, never two phone clocks: a pending record's `updatedAt` is a
// provisional device time and rule 3 returns before it is read.
//
// All merge policy lives in this file, so a change of rules touches nothing else.

const isoInstantPattern = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}(?::?\d{2})?)$/

const normaliseOffset = (offset: string): string => {
  if (offset === 'Z') return offset
  const digits = offset.slice(1).replace(':', '')
  const minutes = digits.length === 2 ? '00' : digits.slice(2)
  return `${offset[0]}${digits.slice(0, 2)}:${minutes}`
}

/**
 * Nanoseconds since the epoch. Postgres sends microseconds, which a JavaScript Date would cut to
 * milliseconds; two writes in the same millisecond must still compare correctly.
 */
const toInstant = (timestamp: string, recordId: string): bigint => {
  const match = isoInstantPattern.exec(timestamp)
  const [, wholeSeconds, fraction = '', offset] = match ?? []
  const milliseconds = wholeSeconds && offset ? Date.parse(`${wholeSeconds}${normaliseOffset(offset)}`) : Number.NaN
  if (Number.isNaN(milliseconds)) {
    throw new SyncError(
      'invalidTimestamp',
      `Record ${recordId} has updatedAt "${timestamp}", which is not an ISO 8601 instant with an offset.`,
    )
  }
  return BigInt(milliseconds) * 1_000_000n + BigInt(fraction.padEnd(9, '0'))
}

export const mergeRecord = <TFields extends object>(
  local: SyncRecord<TFields> | undefined,
  remote: SyncRecord<TFields>,
  localPending: boolean,
): MergeResult<TFields> => {
  const remoteInstant = toInstant(remote.updatedAt, remote.id)
  if (!local) return { decision: 'takeRemote', record: remote }
  if (local.id !== remote.id) {
    throw new SyncError('idMismatch', `Cannot merge record ${local.id} with record ${remote.id}.`)
  }
  if (remote.deleted) return { decision: 'takeRemote', record: remote }
  if (local.deleted) return { decision: 'keepLocal', record: local }
  if (localPending) return { decision: 'keepLocal', record: local }

  const localInstant = toInstant(local.updatedAt, local.id)
  if (remoteInstant < localInstant) return { decision: 'keepLocal', record: local }
  return { decision: 'takeRemote', record: remote }
}

/**
 * Merges one pulled page into the local copies of one table. Returns the records to write
 * locally (where the remote copy won), one per id, and the pending ids that lost to a tombstone.
 * A page may repeat an id; later copies are merged against the result of earlier ones.
 */
export const mergePulledRecords = <TFields extends object>(
  localById: ReadonlyMap<string, SyncRecord<TFields>>,
  pulled: readonly SyncRecord<TFields>[],
  pendingIds: ReadonlySet<string>,
): MergeOutcome<TFields> => {
  const current = new Map(localById)
  const writes = new Map<string, SyncRecord<TFields>>()
  const discardPendingIds = new Set<string>()
  for (const remote of pulled) {
    const pending = pendingIds.has(remote.id) && !discardPendingIds.has(remote.id)
    const { decision, record } = mergeRecord(current.get(remote.id), remote, pending)
    if (decision === 'keepLocal') continue
    current.set(record.id, record)
    writes.set(record.id, record)
    // Rule 3 keeps every pending change, except one beaten by a tombstone (rule 2).
    if (pending) discardPendingIds.add(record.id)
  }
  return { writes: [...writes.values()], discardPendingIds: [...discardPendingIds] }
}

/**
 * Decides what to store from a push response for one table. The server copy is the truth for a
 * record with no newer local change. A record edited again while the push was in flight keeps
 * its newer local copy (still pending), unless the server copy is a tombstone: then delete wins
 * and the pending edit is discarded.
 */
export const mergePushedRecords = <TFields extends object>(
  accepted: readonly SyncRecord<TFields>[],
  pendingIds: ReadonlySet<string>,
): MergeOutcome<TFields> => {
  const writes = new Map<string, SyncRecord<TFields>>()
  const discardPendingIds = new Set<string>()
  for (const stored of accepted) {
    // Stored copies are compared by later pulls, so they must carry a valid server time.
    toInstant(stored.updatedAt, stored.id)
    const pending = pendingIds.has(stored.id)
    if (pending && !stored.deleted) continue
    writes.set(stored.id, stored)
    if (pending) discardPendingIds.add(stored.id)
  }
  return { writes: [...writes.values()], discardPendingIds: [...discardPendingIds] }
}
