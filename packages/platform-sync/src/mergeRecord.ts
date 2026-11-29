import { SyncError } from './SyncError'
import type { MergeResult, SyncRecord } from './types'

// Last-write-wins per record (architecture 5.3). "Last" means last to reach the server: the server
// stamps `updatedAt` on every write, so only server times are compared, never two phone clocks.
//
// Rules, in order:
// 1. No local copy: take the remote one.
// 2. The local copy has an unpushed change: keep it. It is pushed next and the server stamps it
//    later than anything already there, so it is the last write.
// 3. Otherwise the later `updatedAt` wins.
// 4. Equal `updatedAt`: a delete wins, so a tie never brings a deleted record back. If both or
//    neither are deleted, the server copy wins.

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

const resolveTie = <TFields extends object>(
  local: SyncRecord<TFields>,
  remote: SyncRecord<TFields>,
): MergeResult<TFields> => {
  if (local.deleted && !remote.deleted) return { decision: 'keepLocal', record: local }
  return { decision: 'takeRemote', record: remote }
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
  if (localPending) return { decision: 'keepLocal', record: local }

  const localInstant = toInstant(local.updatedAt, local.id)
  if (remoteInstant > localInstant) return { decision: 'takeRemote', record: remote }
  if (remoteInstant < localInstant) return { decision: 'keepLocal', record: local }
  return resolveTie(local, remote)
}

/**
 * Merges one pulled page into the local copies of one table and returns the records to write
 * locally (the ones where the remote copy won), one per id. A page may repeat an id; later
 * copies are merged against the result of earlier ones.
 */
export const mergePulledRecords = <TFields extends object>(
  localById: ReadonlyMap<string, SyncRecord<TFields>>,
  pulled: readonly SyncRecord<TFields>[],
  pendingIds: ReadonlySet<string>,
): readonly SyncRecord<TFields>[] => {
  const current = new Map(localById)
  const writes = new Map<string, SyncRecord<TFields>>()
  for (const remote of pulled) {
    const { decision, record } = mergeRecord(current.get(remote.id), remote, pendingIds.has(remote.id))
    if (decision === 'takeRemote') {
      current.set(record.id, record)
      writes.set(record.id, record)
    }
  }
  return [...writes.values()]
}
