import { maxRejections, maxUnanswered } from './consts/rejectionLimits'
import { defaultPullTables } from './consts/syncTables'
import { mergePulledRecords, mergePushedRecords } from './mergeRecord'
import { defaultRetryOptions, withRetry } from './retry'
import { SyncError } from './SyncError'
import type {
  OutboxEntry,
  OutboxKey,
  PushRejection,
  PushResult,
  RetryOptions,
  SyncClient,
  SyncClientOptions,
  SyncCursor,
  SyncRunResult,
  SyncTable,
} from './types'

// Server limits (apps/backend sync_push and sync_pull).
const maxPushBatch = 500
const maxPullPage = 1000

type RunTotals = {
  pushed: number
  written: number
  rejected: PushRejection[]
  parked: PushRejection[]
  dropped: OutboxKey[]
  discarded: OutboxKey[]
}

type Failure = { phase: 'push' | 'pull'; table: SyncTable; error: unknown }

const checkSize = (name: string, value: number, max: number): number => {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new SyncError('invalidOption', `${name} must be an integer from 1 to ${max}, got ${value}.`)
  }
  return value
}

const groupByTable = (entries: readonly OutboxEntry[]): Map<SyncTable, OutboxEntry[]> => {
  const groups = new Map<SyncTable, OutboxEntry[]>()
  for (const entry of entries) {
    const group = groups.get(entry.table) ?? []
    group.push(entry)
    groups.set(entry.table, group)
  }
  return groups
}

const rejectionLimit = (reason: PushRejection['reason']): number =>
  reason === 'unanswered' ? maxUnanswered : maxRejections

const chunk = <T>(items: readonly T[], size: number): T[][] => {
  const chunks: T[][] = []
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size))
  return chunks
}

/**
 * Sync between the device and the server (architecture 5.3): push the outbox, then pull each
 * table from its cursor and merge with `mergePulledRecords`. Network calls go through the given
 * transport and are retried with back-off. A run stops at the first call that still fails after
 * its retries (usually: offline); everything done before it is kept, and the next run carries on.
 */
export const createSyncClient = (options: SyncClientOptions): SyncClient => {
  const { transport, outbox, store } = options
  const pullTables = options.pullTables ?? defaultPullTables
  const pushBatchSize = checkSize('pushBatchSize', options.pushBatchSize ?? 200, maxPushBatch)
  const pullPageSize = checkSize('pullPageSize', options.pullPageSize ?? 500, maxPullPage)
  const retry: RetryOptions = { ...defaultRetryOptions, ...options.retry }
  checkSize('retry.maxAttempts', retry.maxAttempts, 100)

  /**
   * Counts server refusals and parks entries that reached their limit (architecture 5.3.2,
   * decision 5). Rejected events are removed at once: they have no value to the user, and
   * `forbidden` there means no consent.
   */
  const handleRejections = async (
    table: SyncTable,
    byId: ReadonlyMap<string, OutboxEntry>,
    rejected: readonly PushRejection[],
    totals: RunTotals,
  ) => {
    totals.rejected.push(...rejected)
    if (table === 'events') {
      await outbox.discard(rejected)
      return
    }
    const counted = await outbox.recordRejection(rejected.flatMap(({ id }) => byId.get(id) ?? []))
    const rejectionsById = new Map(counted.map((entry) => [entry.id, entry.rejections]))
    const parked = rejected.filter(({ id, reason }) => (rejectionsById.get(id) ?? 0) >= rejectionLimit(reason))
    await outbox.park(parked)
    totals.parked.push(...parked)
  }

  /** The server has no row for a dropped update (deleted and purged): tombstone the local copy (decision 3). */
  const handleDropped = async (table: SyncTable, dropped: readonly OutboxKey[], totals: RunTotals) => {
    await outbox.discard(dropped)
    if (dropped.length > 0) await store.markDeleted(table, dropped.map(({ id }) => id))
    totals.dropped.push(...dropped)
  }

  const applyPushResult = async (table: SyncTable, batch: readonly OutboxEntry[], result: PushResult, totals: RunTotals) => {
    const byId = new Map(batch.map((entry) => [entry.id, entry]))
    const answered = new Set<string>()

    const accepted = result.accepted.filter((record) => byId.has(record.id))
    await outbox.acknowledge(accepted.flatMap((record) => byId.get(record.id) ?? []))
    for (const record of accepted) answered.add(record.id)
    totals.pushed += accepted.length

    const dropped = result.dropped.filter((id) => byId.has(id)).map((id) => ({ table, id }))
    for (const { id } of dropped) answered.add(id)
    await handleDropped(table, dropped, totals)

    const rejected: PushRejection[] = []
    for (const { id, reason } of result.rejected) {
      if (id === null || !byId.has(id) || answered.has(id)) continue
      answered.add(id)
      rejected.push({ table, id, reason })
    }
    // A change the response does not mention is treated like a refusal and pushed again later.
    for (const entry of batch) {
      if (!answered.has(entry.id)) rejected.push({ table, id: entry.id, reason: 'unanswered' })
    }
    await handleRejections(table, byId, rejected, totals)

    const { writes, discardPendingIds } = mergePushedRecords(accepted, await outbox.pendingIds(table))
    if (writes.length > 0) await store.putRecords(table, writes)
    const discarded = discardPendingIds.map((id) => ({ table, id }))
    await outbox.discard(discarded)
    totals.written += writes.length
    totals.discarded.push(...discarded)
  }

  const pushAll = async (totals: RunTotals): Promise<Failure | undefined> => {
    const waiting = await outbox.size()
    if (waiting === 0) return undefined
    // A snapshot: changes made during the run are pushed by the next run.
    const snapshot = await outbox.peek(waiting)
    for (const [table, entries] of groupByTable(snapshot)) {
      for (const batch of chunk(entries, pushBatchSize)) {
        const changes = batch.map(({ operation, record }) => ({ operation, record }))
        let result: PushResult
        try {
          result = await withRetry(() => transport.push(table, changes), retry)
        } catch (error) {
          // A network failure says nothing about the change, so it is not counted (decision 5).
          return { phase: 'push', table, error }
        }
        await applyPushResult(table, batch, result, totals)
      }
    }
    return undefined
  }

  const pullTable = async (table: SyncTable, totals: RunTotals): Promise<Failure | undefined> => {
    let cursor: SyncCursor | null = await store.getCursor(table)
    for (;;) {
      const from = cursor
      let page
      try {
        page = await withRetry(() => transport.pull(table, from, pullPageSize), retry)
      } catch (error) {
        return { phase: 'pull', table, error }
      }

      if (page.records.length > 0) {
        const ids = page.records.map((record) => record.id)
        const local = await store.getRecords(table, ids)
        const { writes, discardPendingIds } = mergePulledRecords(local, page.records, await outbox.pendingIds(table))
        if (writes.length > 0) await store.putRecords(table, writes)
        const discarded = discardPendingIds.map((id) => ({ table, id }))
        await outbox.discard(discarded)
        totals.written += writes.length
        totals.discarded.push(...discarded)
      }

      const moved = page.nextCursor !== null && page.nextCursor !== cursor
      if (moved && page.nextCursor !== null) {
        await store.setCursor(table, page.nextCursor)
        cursor = page.nextCursor
      }
      if (!page.hasMore) return undefined
      if (!moved) {
        const error = new SyncError('stalledCursor', `Pull of ${table} said more pages follow but did not move the cursor.`)
        return { phase: 'pull', table, error }
      }
    }
  }

  const run = async (): Promise<SyncRunResult> => {
    const totals: RunTotals = { pushed: 0, written: 0, rejected: [], parked: [], dropped: [], discarded: [] }
    // Push before pull: a pulled page then never overwrites a change that is still waiting.
    const failure =
      (await pushAll(totals)) ??
      (await pullTables.reduce<Promise<Failure | undefined>>(
        async (previous, table) => (await previous) ?? pullTable(table, totals),
        Promise.resolve(undefined),
      ))
    return failure ? { ...totals, status: 'failed', ...failure } : { ...totals, status: 'complete' }
  }

  let running: Promise<SyncRunResult> | undefined

  const sync: SyncClient['sync'] = () => {
    running ??= run().finally(() => {
      running = undefined
    })
    return running
  }

  return { sync }
}
