import { maxRejections, maxUnanswered } from './consts/rejectionLimits'
import { defaultPullTables } from './consts/syncTables'
import { mergePulledRecords, mergePushedRecords } from './mergeRecord'
import { defaultRetryOptions, withRetry } from './retry'
import { isRetryableSyncError, noSuchFunctionCode, SyncTransportError } from './supabaseTransport'
import { SyncError } from './SyncError'
import type {
  OutboxEntry,
  OutboxKey,
  PullPage,
  PushRejection,
  PushRekey,
  PushResult,
  RetryOptions,
  SyncClient,
  SyncClientOptions,
  SyncCursor,
  SyncLocal,
  SyncRecord,
  SyncRunResult,
  SyncTable,
} from './types'

// Server limits (apps/backend sync_push and sync_pull).
const maxPushBatch = 500
const maxPullPage = 1000
// After a restore of the server a run starts again. Twice: another restore can come in between. A server that goes on
// refusing is then an ordinary failure, not an endless loop.
const maxRestoresFollowed = 2

type RunTotals = {
  pushed: number
  written: number
  rejected: PushRejection[]
  parked: PushRejection[]
  rekeyed: OutboxKey[]
  reconciled: OutboxKey[]
  dropped: OutboxKey[]
  discarded: OutboxKey[]
  heldBack: SyncTable[]
  skipped: Partial<Record<SyncTable, number>>
}

const noTotals = (): RunTotals => ({
  pushed: 0,
  written: 0,
  rejected: [],
  parked: [],
  rekeyed: [],
  reconciled: [],
  dropped: [],
  discarded: [],
  heldBack: [],
  skipped: {},
})

const addSkipped = (totals: RunTotals, table: SyncTable, count: number) => {
  if (count > 0) totals.skipped[table] = (totals.skipped[table] ?? 0) + count
}

/** Adds what one push answer did, once it is saved. */
const addPushed = (totals: RunTotals, table: SyncTable, answer: RunTotals) => {
  totals.pushed += answer.pushed
  totals.written += answer.written
  totals.rejected.push(...answer.rejected)
  totals.parked.push(...answer.parked)
  totals.rekeyed.push(...answer.rekeyed)
  totals.dropped.push(...answer.dropped)
  totals.discarded.push(...answer.discarded)
  addSkipped(totals, table, answer.skipped[table] ?? 0)
}

/** The server's record that takes the place of this phone's `fromId` can never be stored here (RF-230). */
class UnstorableRekeyError extends Error {
  readonly fromId: string

  constructor(fromId: string) {
    super('The record that replaces a pushed one cannot be stored on this phone.')
    this.name = 'UnstorableRekeyError'
    this.fromId = fromId
  }
}

type Failure = { phase: 'push' | 'pull'; table: SyncTable; error: unknown }

/** Runs one phase over the tables, without the ones this run skips. */
type EachTable = (tables: readonly SyncTable[], syncTable: (table: SyncTable) => Promise<Failure | undefined>) => Promise<Failure | undefined>

// Key order and absent-versus-undefined do not count: the outbox keeps a record as JSON, the store rebuilds it.
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, field]) => field !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, field]) => [key, canonical(field)]),
  )
}

/** Whether two copies of a record hold the same values. */
const sameContent = (a: object, b: object): boolean => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

const checkSize = (name: string, value: number, max: number): number => {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new SyncError('invalidOption', `${name} must be an integer from 1 to ${max}, got ${value}.`)
  }
  return value
}

// Pushed (and pulled) before every other table, whatever the outbox order: the server accepts the market setting and
// consent decisions without the health-data consent and refuses health tables until a grant that counts has arrived
// (architecture 13.4). A new grant queued after older health changes must reach the server first, or the pass would
// stop at the older ones. The market setting goes first of all: a grant counts only in the user's market, and the
// server refuses an AI-reading grant until the health grant counts (decision 44 with C2), so an AI grant pushed before
// the first settings row would be refused and counted toward parking.
const firstTables: readonly SyncTable[] = ['user_settings', 'consents']

// Tables that send only the fields the person changed (RF-251, RF-252, RF-312, RF-321, RF-326). A record of theirs names no others, so the server's
// record fills them in when a change moves onto it.
const changedFieldsTables: readonly SyncTable[] = ['health_number_settings', 'profile', 'checkins', 'weekly_answers', 'tobacco']

// A table and the one it follows, both ways, and that it waits for when the server refuses that one (RF-264): another phone
// must not see an older weight gone without the past days' scores (RF-245), a drinks answer without the day's meals
// (RF-157), or a blood sugar number without "Leave blood sugar out of my score".
const waitsFor: Partial<Record<SyncTable, SyncTable>> = {
  health_daily: 'score_snapshots',
  checkins: 'food_days',
  health_numbers: 'health_number_settings',
}

/** The given tables once each: `firstTables`, then the others in their own order, each after the one it waits for. */
const inSyncOrder = (tables: readonly SyncTable[]): SyncTable[] => {
  const given = new Set(tables)
  const withEarlier = tables.flatMap((table) => {
    const earlier = waitsFor[table]
    return earlier !== undefined && given.has(earlier) ? [earlier, table] : [table]
  })
  return [...new Set([...firstTables.filter((table) => given.has(table)), ...withEarlier])]
}

/**
 * The server refused this one table: it doesn't know it yet, can't read what this phone asks, or calls every cursor of it
 * expired (RF-261). The other tables can go on. Not PGRST202: without the function no table can. Not the first tables:
 * health data must not go before the person's own "no" (architecture 13.4).
 */
const isTableRefused = (table: SyncTable, error: unknown): boolean => {
  if (firstTables.includes(table)) return false
  if (error instanceof SyncError) return error.code === 'unexpectedCursorExpiry'
  return error instanceof SyncTransportError && error.kind === 'request' && error.code !== noSuchFunctionCode
}

const groupByTable = (entries: readonly OutboxEntry[]): Map<SyncTable, OutboxEntry[]> => {
  const groups = new Map<SyncTable, OutboxEntry[]>(inSyncOrder(entries.map(({ table }) => table)).map((table) => [table, []]))
  for (const entry of entries) {
    groups.get(entry.table)?.push(entry)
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
 * A table the server refuses is skipped, both ways, and so is the one that waits for it; the others go on, and the run
 * counts as failed (RF-264).
 */
export const createSyncClient = (options: SyncClientOptions): SyncClient => {
  const { transport, outbox, store, inTransaction } = options
  // Consents first here too: a second phone must learn of a withdrawal (or a new grant) before the server refuses
  // its health tables with consentRequired, which stops the pass.
  const pullTables = inSyncOrder(options.pullTables ?? defaultPullTables)
  const pushBatchSize = checkSize('pushBatchSize', options.pushBatchSize ?? 200, maxPushBatch)
  const pullPageSize = checkSize('pullPageSize', options.pullPageSize ?? 500, maxPullPage)
  const givenRetry: RetryOptions = { ...defaultRetryOptions, ...options.retry }
  const retry: RetryOptions = { ...givenRetry, isRetryable: (error) => isRetryableSyncError(error) && givenRetry.isRetryable(error) }
  checkSize('retry.maxAttempts', retry.maxAttempts, 100)

  /**
   * What was parked and is in no result yet. A run that starts again after a restore, or ends with an error, has saved it all
   * the same, and the app acts on it (a refused review day goes).
   */
  let parkedSinceResult: PushRejection[] = []

  /**
   * A request, tried again with back-off. The consent and the stop are asked before every try: either can come while one
   * waits (RF-131, RF-270).
   */
  const send = <T>(table: SyncTable, request: () => Promise<T>): Promise<T> =>
    withRetry(async () => {
      if (options.hasHealthConsent && !firstTables.includes(table) && !(await options.hasHealthConsent())) {
        throw new SyncTransportError('consentRequired', undefined)
      }
      // Last: a stop can come while the consent is read.
      if (options.isStopped?.()) throw new SyncTransportError('stopped', undefined)
      return request()
    }, retry)

  /**
   * Counts server refusals and parks entries that reached their limit (architecture 5.3.2,
   * decision 5). Rejected events are removed at once: they have no value to the user, and
   * `forbidden` there means no consent.
   */
  const handleRejections = async (
    { outbox }: SyncLocal,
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
  const handleDropped = async ({ outbox, store }: SyncLocal, table: SyncTable, dropped: readonly OutboxKey[], totals: RunTotals) => {
    await outbox.discard(dropped)
    if (dropped.length > 0) await store.markDeleted(table, dropped.map(({ id }) => id))
    totals.dropped.push(...dropped)
  }

  /**
   * The server stored this insert over its live record for the same day (decision 1): the local
   * row under our id goes, the server row takes its place. An edit made during the push moves
   * onto the server's id as an update.
   */
  const applyRekey = async ({ outbox, store }: SyncLocal, table: SyncTable, entry: OutboxEntry, { fromId, record }: PushRekey) => {
    const pending = await outbox.pendingIds(table)
    const local = await store.getRecords(table, [fromId, record.id])
    const target = local.get(record.id)
    const fromCopy = local.get(fromId)
    // RF-115: the server's record is deleted on this phone and that delete has not reached the server (refused, or
    // parked until an app update). The day was entered again since, so the newer insert is what the user wants: the
    // insert moves onto the server's record as an update, replacing the delete, like an edit made during the push.
    // Otherwise the skip below would leave the tombstone, the day would vanish here, and the delete, pushed later,
    // would remove the merged day on the server.
    const targetDeletePending = pending.has(record.id) && target?.deleted === true
    // An edit made during the push: the local copy is no longer what was pushed. Found by content, not by
    // acknowledging first, because acknowledging would turn it into an update of an id the server does not have
    // before its move onto the server's id is safe in the outbox (RF-116).
    const newerEdit = fromCopy !== undefined && pending.has(fromId) && !sameContent(fromCopy, entry.record) ? fromCopy : undefined
    if (newerEdit || targetDeletePending) await store.markSent?.(table, [{ ...entry, stored: record }])
    // Read again: without what the server has just stored.
    const movingCopy = async () => (await store.getRecords(table, [fromId])).get(fromId)
    // A row sent again after a restore of the server is not the last word: the server compared the versions and answered
    // with the winner. That one is stored in place of the waiting delete and not sent: as a new edit, without its original
    // stamp, it would beat a newer version another phone still has (architecture 5.3.12).
    const winnerReplacesDelete = targetDeletePending && !newerEdit && entry.originalStamp !== null
    const moving = newerEdit
      ? ((await movingCopy()) ?? newerEdit)
      : targetDeletePending && !winnerReplacesDelete
        ? ((await movingCopy()) ?? record)
        : undefined
    const moved = moving === undefined ? undefined : { ...moving, id: record.id }
    // Left out, the day would be gone from this phone: its own record is removed below. So all of it is undone (pushTable).
    const putInPlace = async (replacement: SyncRecord) => {
      const skipped = await store.putRecords(table, [replacement])
      if (skipped && skipped.length > 0) throw new UnstorableRekeyError(fromId)
    }
    // The server's record already on the phone (the skip below, or an edit moved onto it) is named, so the store puts
    // the removed row's local-only columns onto it where its own are empty, instead of dropping them (RF-114). A
    // tombstone target holds them in a carry, which the moved record takes when it revives the tombstone.
    const targetIsLocal = target !== undefined
    // RF-116: in the app all of this is one transaction (`inTransaction`). The order also survives a stop between any two
    // writes, for a store without one. The outbox is written first, because it is what a later pass
    // acts on: the moved update replaces a pending delete of the server's record (one entry per record), and the
    // pushed insert stays queued until the local row is gone. A crash before the discard pushes the insert again and
    // the server rekeys it again; after it, the queued update (or, with nothing to move, the next pull, as the server
    // stamped its record on this write) brings the day back. Never a tombstone with nothing pending.
    if (moved) await outbox.enqueue(table, moved, 'update', record.updatedAt)
    // The delete goes before the winner is stored, or the store would take the winner for a waiting edit of this phone.
    if (winnerReplacesDelete) await outbox.discard([{ table, id: record.id }])
    await store.removeRecords(table, [fromId], targetIsLocal ? { mergeInto: record.id } : undefined)
    // The pushed insert goes last: until then a stop sends it again, and the server answers with the winner again. A later
    // pull would not bring the day back over the tombstone.
    if (winnerReplacesDelete) await putInPlace(record)
    await outbox.discard([{ table, id: fromId }])
    if (moved) {
      await putInPlace(changedFieldsTables.includes(table) ? { ...record, ...moved } : moved)
    } else if (!pending.has(record.id)) {
      await putInPlace(record)
    }
  }

  const handleRekeyed = async (
    local: SyncLocal,
    table: SyncTable,
    byId: ReadonlyMap<string, OutboxEntry>,
    rekeyed: readonly PushRekey[],
    totals: RunTotals,
  ) => {
    for (const rekey of rekeyed) {
      const entry = byId.get(rekey.fromId)
      if (!entry) continue
      await applyRekey(local, table, entry, rekey)
      totals.rekeyed.push({ table, id: rekey.fromId })
      totals.pushed += 1
      totals.written += 1
    }
  }

  /** Counts what the store left out because this phone can never store it (RF-230). It is never a delete, so no waiting change is lost. */
  const storeWrites = async (store: SyncLocal['store'], table: SyncTable, writes: readonly SyncRecord[], totals: RunTotals) => {
    if (writes.length === 0) return
    const skipped = (await store.putRecords(table, writes)) ?? []
    totals.written += writes.length - skipped.length
    addSkipped(totals, table, skipped.length)
  }

  const applyPushResult = async (
    local: SyncLocal,
    table: SyncTable,
    batch: readonly OutboxEntry[],
    result: PushResult,
    unstorableRekeys: ReadonlySet<string>,
    totals: RunTotals,
  ) => {
    const { outbox, store } = local
    const byId = new Map(batch.map((entry) => [entry.id, entry]))
    const answered = new Set<string>()

    const accepted = result.accepted.filter((record) => byId.has(record.id))
    const acknowledged = accepted.flatMap((stored) => {
      const entry = byId.get(stored.id)
      return entry ? [{ ...entry, stored }] : []
    })
    if (acknowledged.length > 0) await store.markSent?.(table, acknowledged)
    await outbox.acknowledge(acknowledged)
    for (const record of accepted) answered.add(record.id)
    totals.pushed += accepted.length

    const rekeyed = result.rekeyed.filter(({ fromId }) => byId.has(fromId) && !answered.has(fromId))
    for (const { fromId } of rekeyed) answered.add(fromId)
    await handleRekeyed(local, table, byId, rekeyed.filter(({ fromId }) => !unstorableRekeys.has(fromId)), totals)
    // The account has the version that was sent, and this phone keeps its own record. Parked at once: sent again on every
    // pass, it would replace what another phone saves for that day meanwhile. An app update tries it again. An edit made
    // during the push is not in the account: it stays waiting, and the next pass sends it.
    const unchanged = await outbox.recordRejection([...unstorableRekeys].flatMap((id) => byId.get(id) ?? []))
    const unstorable = unchanged.map(({ id }): PushRejection => ({ table, id, reason: 'unstorable' }))
    await outbox.park(unstorable)
    totals.parked.push(...unstorable)
    addSkipped(totals, table, unstorableRekeys.size)

    const dropped = result.dropped.filter((id) => byId.has(id)).map((id) => ({ table, id }))
    for (const { id } of dropped) answered.add(id)
    await handleDropped(local, table, dropped, totals)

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
    await handleRejections(local, table, byId, rejected, totals)

    const { writes, discardPendingIds } = mergePushedRecords(accepted, await outbox.pendingIds(table))
    await storeWrites(store, table, writes, totals)
    const discarded = discardPendingIds.map((id) => ({ table, id }))
    await outbox.discard(discarded)
    totals.discarded.push(...discarded)
  }

  /**
   * Saves one push answer, all or nothing. When a record that replaces one of this phone's can't be stored, it is done again
   * with that one set aside; each round sets one more aside, so it ends.
   */
  const savePushAnswer = async (table: SyncTable, batch: readonly OutboxEntry[], result: PushResult, totals: RunTotals) => {
    const unstorableRekeys = new Set<string>()
    for (;;) {
      const answer = noTotals()
      try {
        await inTransaction((local) => applyPushResult(local, table, batch, result, unstorableRekeys, answer))
        return addPushed(totals, table, answer)
      } catch (error) {
        if (!(error instanceof UnstorableRekeyError) || unstorableRekeys.has(error.fromId)) throw error
        unstorableRekeys.add(error.fromId)
      }
    }
  }

  /** One table's waiting changes, in batches, until a call fails. */
  const pushTable = async (table: SyncTable, entries: readonly OutboxEntry[], totals: RunTotals): Promise<Failure | undefined> => {
    for (const batch of chunk(entries, pushBatchSize)) {
      const changes = batch.map(({ operation, record, originalStamp }) => ({ operation, record, ...(originalStamp ? { originalStamp } : {}) }))
      let result: PushResult
      try {
        result = await send(table, () => transport.push(table, changes))
      } catch (error) {
        // A failed or refused call says nothing about a single change, so none is counted (decision 5).
        return { phase: 'push', table, error }
      }
      await savePushAnswer(table, batch, result, totals)
    }
    return undefined
  }

  const pushAll = async (totals: RunTotals, eachTable: EachTable): Promise<Failure | undefined> => {
    const waiting = await outbox.size()
    if (waiting === 0) return undefined
    // A snapshot: changes made during the run are pushed by the next run.
    const snapshot = await outbox.peek(waiting)
    const pushEntries = (entries: readonly OutboxEntry[]) => {
      const groups = groupByTable(entries)
      return eachTable([...groups.keys()], (table) => pushTable(table, groups.get(table) ?? [], totals))
    }
    const failure = await pushEntries(snapshot)
    if (failure || !snapshot.some(({ originalStamp }) => originalStamp !== null)) return failure
    // After a restore of the server, a row goes first and the changes that waited behind it now (RF-312), before the pull.
    // Not sleep times from before they synced, which the answer to that row just queued: they would make the row the newest
    // one before the phone with the newer answers is back. They go in the next pass, as without a restore.
    const sent = new Set(snapshot.map(({ sequence }) => sequence))
    const left = await outbox.size()
    if (left === 0) return undefined
    return pushEntries((await outbox.peek(left)).filter(({ sequence, record }) => !sent.has(sequence) && !('sleepOnlyIfEmpty' in record)))
  }

  const mergePage = async ({ outbox, store }: SyncLocal, table: SyncTable, records: PullPage['records'], totals: RunTotals) => {
    // A consent decision never changes on the server, so its copy always goes to the store, which takes over a corrected
    // time. By `updatedAt` alone, a decision this phone dated in the future would never be corrected (RF-225).
    const local = table === 'consents' ? new Map() : await store.getRecords(table, records.map((record) => record.id))
    const { writes, discardPendingIds } = mergePulledRecords(local, records, await outbox.pendingIds(table))
    await storeWrites(store, table, writes, totals)
    const discarded = discardPendingIds.map((id) => ({ table, id }))
    await outbox.discard(discarded)
    totals.discarded.push(...discarded)
  }

  /**
   * After a full re-pull (decision 4): local records the server did not return were purged
   * there. Tombstone the live ones and discard their pending updates; pending inserts are new
   * on this phone and stay.
   */
  const reconcile = async ({ outbox, store }: SyncLocal, table: SyncTable, seenIds: ReadonlySet<string>, totals: RunTotals) => {
    const pendingInserts = await outbox.pendingIds(table, 'insert')
    const unseen = (await store.listIds(table)).filter((id) => !seenIds.has(id) && !pendingInserts.has(id))
    const pending = await outbox.pendingIds(table)
    const discarded = unseen.filter((id) => pending.has(id)).map((id) => ({ table, id }))
    await outbox.discard(discarded)
    const live = [...(await store.getRecords(table, unseen)).values()].filter((record) => !record.deleted)
    if (live.length > 0) await store.markDeleted(table, live.map((record) => record.id))
    totals.discarded.push(...discarded)
    totals.reconciled.push(...live.map((record) => ({ table, id: record.id })))
    await store.setFullPull(table, null)
  }

  const pullTable = async (table: SyncTable, totals: RunTotals): Promise<Failure | undefined> => {
    let cursor: SyncCursor | null = await store.getCursor(table)
    const fullPull = await store.getFullPull(table)
    // Without a position every row comes again, so ids noted before the app stopped say nothing: one can be deleted since.
    let seenIds: Set<string> | undefined = fullPull ? new Set(cursor === null ? [] : fullPull.seenIds) : undefined
    let hasStartedOver = false
    for (;;) {
      const from = cursor
      let page: PullPage
      try {
        page = await send(table, () => transport.pull(table, from, pullPageSize))
      } catch (error) {
        return { phase: 'pull', table, error }
      }

      if (page.cursorExpired) {
        // Starting over a second time would go on without end, and nothing else would sync (RF-261).
        if (from === null || hasStartedOver) {
          const error = new SyncError('unexpectedCursorExpiry', `Pull of ${table} said the cursor expired, although it had started from the beginning.`)
          return { phase: 'pull', table, error }
        }
        hasStartedOver = true
        seenIds = new Set()
        await store.setFullPull(table, { seenIds: [] })
        await store.setCursor(table, null)
        cursor = null
        continue
      }

      if (page.records.length > 0) await inTransaction((local) => mergePage(local, table, page.records, totals))
      if (seenIds) {
        for (const record of page.records) seenIds.add(record.id)
        await store.setFullPull(table, { seenIds: [...seenIds] })
      }

      const moved = page.nextCursor !== null && page.nextCursor !== cursor
      if (moved && page.nextCursor !== null) {
        if (page.hasMore) await store.setHasMorePages?.(table, true)
        await store.setCursor(table, page.nextCursor)
        cursor = page.nextCursor
      }
      if (!page.hasMore) {
        await store.setHasMorePages?.(table, false)
        if (page.heldBack === true) totals.heldBack.push(table)
        // RF-111: a full pull that held rows back has not seen the whole table, so rows it did not return may be young,
        // not purged. The full-pull state stays; a later pass goes on from the cursor and reconciles then.
        const seen = seenIds
        if (seen && page.heldBack !== true) await inTransaction((local) => reconcile(local, table, seen, totals))
        return undefined
      }
      if (!moved) {
        const error = new SyncError('stalledCursor', `Pull of ${table} said more pages follow but did not move the cursor.`)
        return { phase: 'pull', table, error }
      }
    }
  }

  const run = async (): Promise<SyncRunResult> => {
    await options.beforeRun?.()
    const totals: RunTotals = { ...noTotals(), parked: parkedSinceResult }
    const refused = new Map<SyncTable, Failure>()
    const isSkipped = (table: SyncTable): boolean => {
      const earlier = waitsFor[table]
      return refused.has(table) || (earlier !== undefined && refused.has(earlier))
    }
    // Until a failure that is not about one table.
    const eachTable: EachTable = async (tables, syncTable) => {
      for (const table of tables) {
        if (isSkipped(table)) continue
        const failure = await syncTable(table)
        if (failure && !isTableRefused(table, failure.error)) return failure
        if (failure) refused.set(table, failure)
      }
      return undefined
    }
    // Push before pull: a pulled page then never overwrites a change that is still waiting. A failure that stopped the run is
    // reported before a refused table: waiting can help there.
    const stopped = (await pushAll(totals, eachTable)) ?? (await eachTable(pullTables, (table) => pullTable(table, totals)))
    const failure = stopped ?? [...refused.values()][0]
    return failure ? { ...totals, status: 'failed', ...failure } : { ...totals, status: 'complete' }
  }

  const followsRestore = async (result: SyncRunResult): Promise<boolean> => {
    if (result.status !== 'failed' || !(result.error instanceof SyncTransportError) || !result.error.serverRestore) return false
    return (await options.followServerRestore?.(result.error.serverRestore)) ?? false
  }

  // The server refuses before it looks at a row, so a refused run has usually done nothing. If a restore came halfway, what
  // the run did before is saved; of that only what was parked is in the result.
  const runAfterRestores = async (): Promise<SyncRunResult> => {
    let result = await run()
    for (let followed = 0; followed < maxRestoresFollowed && (await followsRestore(result)); followed += 1) result = await run()
    parkedSinceResult = []
    return result
  }

  let running: Promise<SyncRunResult> | undefined

  const sync: SyncClient['sync'] = () => {
    running ??= runAfterRestores().finally(() => {
      running = undefined
    })
    return running
  }

  return { sync }
}
