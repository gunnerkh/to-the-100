import type { AuthService } from '@tothe100/platform-auth'
import {
  createCheckInRepository,
  createConsentSyncRepository,
  createFocusRepository,
  createFoodDayRepository,
  createPeriodicAnswersRepository,
  createSyncOutboxRepository,
  createSyncStateRepository,
  createWeeklyAnswersRepository,
  type CheckInRepository,
  type FocusRepository,
  type FoodDayRepository,
  type PeriodicAnswersRepository,
  type SqlDatabase,
  type SyncStateRepository,
  type WeeklyAnswersRepository,
} from '@tothe100/platform-storage'
import {
  createSupabaseTransport,
  createSyncClient,
  isRetryableSyncError,
  type Outbox,
  type PushRejection,
  type RpcCaller,
  type SyncRunResult,
  type SyncTable,
} from '@tothe100/platform-sync'
import { createOutboxAdapter, createSyncStoreAdapter, localSyncTables, pullTablesFor } from './syncAdapters'
import { createSyncScheduler, type SyncScheduler, type SyncSchedulerOptions, type SyncTrigger } from './syncScheduler'

/**
 * Tables with a local copy, pulled in every build (in platform-sync's order). `weekly_review_state` is local only.
 * `consents` comes first, so a second phone knows the user's AI logging decision before it pulls anything else.
 */
export const appPullTables: readonly SyncTable[] = ['consents', 'checkins', 'food_days', 'weekly_answers', 'periodic_answers', 'focus']

export const parkedEventName = 'sync_change_parked'

/** What the weekly review and Home's focus card show: a pull of any of these reloads them. */
export const weeklyReviewSyncTables: readonly SyncTable[] = ['weekly_answers', 'periodic_answers', 'focus']

/** The confirmed meal logs behind the check-in's Food and Drinks cards. */
export const mealLogSyncTables: readonly SyncTable[] = ['food_days']

/** One listener for several synced tables. The returned function unsubscribes it from all of them. */
export const onAnyTableChanged =
  (sync: Pick<AppSync, 'onTableChanged'>, tables: readonly SyncTable[]) =>
  (listener: () => void): (() => void) => {
    const unsubscribes = tables.map((table) => sync.onTableChanged(table, listener))
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
  }

export type AppSyncBackend = {
  auth: AuthService
  rpc: RpcCaller
}

export type AppSyncDependencies = {
  db: SqlDatabase
  /** `null` when this build has no backend configured: nothing syncs, and nothing is sent anywhere. */
  backend: AppSyncBackend | null
  /**
   * The latest local health-data consent is a grant (compliance 3.3). Without it nothing syncs, except waiting
   * consent decisions (consentsOnlyOutbox): a withdrawal must reach the server so `ai-extract` stops too.
   */
  hasHealthConsent: () => Promise<boolean>
  /** The latest product-improvement consent is a grant; product events are only queued then. */
  allowsProductEvents: () => Promise<boolean>
  appVersion: string
  newId: () => string
  now: () => Date
  scheduler?: Partial<Omit<SyncSchedulerOptions, 'run' | 'canSync' | 'onResult'>>
}

export type AppSync = {
  request: (trigger: SyncTrigger) => void
  /** Called after sync wrote check-ins, so the check-in screens can reload. Returns an unsubscribe. */
  onCheckInsChanged: (listener: () => void) => () => void
  /** Called after sync wrote records of `table`. Returns an unsubscribe. */
  onTableChanged: (table: SyncTable, listener: () => void) => () => void
  deviceId: string
  checkIns: CheckInRepository
  foodDays: FoodDayRepository
  /** The weekly review's tables. Every save and delete is queued for sync in the same transaction. */
  weeklyAnswers: WeeklyAnswersRepository
  periodicAnswers: PeriodicAnswersRepository
  focus: FocusRepository
  /** The tables this phone pulls (those with a local copy). */
  pullTables: readonly SyncTable[]
  outbox: Outbox
  /** One pass now, for tests and debug screens. Respects the same consent and sign-in rules. */
  syncNow: () => Promise<SyncRunResult | 'notAllowed'>
  stop: () => void
  scheduler: SyncScheduler
}

const unparkedVersionKey = 'unparkedForVersion'
const syncedUserKey = 'syncedUserId'

/**
 * Parked changes get another chance after an app update (architecture 5.3.2, decision 5): the new
 * version may accept what the old one sent wrongly. Once per version.
 */
export const unparkAfterUpdate = async (state: SyncStateRepository, outbox: Outbox, appVersion: string) => {
  if ((await state.get(unparkedVersionKey)) === appVersion) return
  await outbox.unparkAll()
  await state.set(unparkedVersionKey, appVersion)
}

/**
 * The outbox as seen by a pass without health-data consent: only waiting `consents` rows (decisions, not health
 * data). Withdrawing the health-data consent records two "no" rows (the AI cascade, Dr. Fatima's ruling of 30 Nov
 * 2026); they are pushed even though the consent is now off, and nothing else is pushed or pulled.
 */
export const consentsOnlyOutbox = (outbox: Outbox): Outbox => {
  const waiting = async () => (await outbox.peek(Math.max(1, await outbox.size()))).filter((entry) => entry.table === 'consents')
  return {
    ...outbox,
    peek: async (limit) => (await waiting()).slice(0, limit),
    size: async () => ((await outbox.size()) === 0 ? 0 : (await waiting()).length),
  }
}

/**
 * Pull cursors belong to one account. When another account signs in on this phone, pull everything again.
 * TODO(Hirao): local records of the earlier account are still on the phone and would be pushed to the new
 * one; decide sign-out behaviour (wipe or keep) before shared phones are supported.
 */
const resetCursorsOnAccountChange = async (state: SyncStateRepository, userId: string, tables: readonly SyncTable[]) => {
  const previous = await state.get(syncedUserKey)
  if (previous === userId) return
  if (previous !== null) {
    for (const table of tables) {
      await state.set(`cursor.${table}`, null)
      await state.set(`fullPull.${table}`, null)
    }
  }
  await state.set(syncedUserKey, userId)
}

/**
 * The neutral `sync_change_parked` event (architecture 5.3.2, decision 5). The events table has no
 * properties column, so only the name, time and app version are sent: never the table, reason, ids or
 * values. Queued only with product-improvement consent; the server refuses events without it anyway.
 */
export const parkedEvents = (
  parked: readonly PushRejection[],
  { newId, now, appVersion, deviceId }: Pick<AppSyncDependencies, 'newId' | 'now' | 'appVersion'> & { deviceId: string },
) =>
  parked.map(() => {
    const at = now().toISOString()
    return {
      id: newId(),
      updatedAt: at,
      deleted: false,
      deviceId,
      name: parkedEventName,
      occurredAt: at,
      appVersion: appVersion.slice(0, 16),
    }
  })

export const createAppSync = async (dependencies: AppSyncDependencies): Promise<AppSync> => {
  const { db, backend, hasHealthConsent, allowsProductEvents, appVersion, newId, now } = dependencies
  const state = createSyncStateRepository(db)
  const checkIns = createCheckInRepository(db)
  const foodDays = createFoodDayRepository(db)
  const weeklyAnswers = createWeeklyAnswersRepository(db)
  const periodicAnswers = createPeriodicAnswersRepository(db)
  const focus = createFocusRepository(db)
  const outbox = createOutboxAdapter(createSyncOutboxRepository(db))
  const deviceId = await state.deviceId(newId)
  const listeners = new Map<SyncTable, Set<() => void>>()
  const tables = localSyncTables({
    consents: createConsentSyncRepository(db),
    checkIns,
    foodDays,
    weekly: { weeklyAnswers, periodicAnswers, focus },
  })
  const pullTables = pullTablesFor(tables)

  await unparkAfterUpdate(state, outbox, appVersion)

  const store = createSyncStoreAdapter({
    tables,
    state,
    onWritten: (table) => listeners.get(table)?.forEach((listener) => listener()),
  })

  const onTableChanged = (table: SyncTable, listener: () => void) => {
    const forTable = listeners.get(table) ?? new Set<() => void>()
    forTable.add(listener)
    listeners.set(table, forTable)
    return () => {
      forTable.delete(listener)
    }
  }

  const client = backend
    ? createSyncClient({
        transport: createSupabaseTransport(backend.rpc),
        outbox,
        store,
        pullTables,
        retry: { isRetryable: isRetryableSyncError },
      })
    : null

  const consentsOnly = backend
    ? createSyncClient({
        transport: createSupabaseTransport(backend.rpc),
        outbox: consentsOnlyOutbox(outbox),
        store,
        pullTables: [],
        retry: { isRetryable: isRetryableSyncError },
      })
    : null

  // Signed in, and either the health-data consent is on (everything syncs) or consent decisions are waiting.
  const canSync = async (): Promise<boolean> => {
    if (!backend || !client) return false
    const { userId } = await backend.auth.current()
    if (!userId) return false
    if (!(await hasHealthConsent()) && (await consentsOnlyOutbox(outbox).size()) === 0) return false
    await resetCursorsOnAccountChange(state, userId, pullTables)
    return true
  }

  const recordParked = async (result: SyncRunResult) => {
    if (result.parked.length === 0 || !(await allowsProductEvents())) return
    for (const event of parkedEvents(result.parked, { newId, now, appVersion, deviceId })) {
      await outbox.enqueue('events', event, 'insert')
    }
  }

  const run = async (): Promise<SyncRunResult> => {
    if (!client || !consentsOnly) throw new Error('No backend configured')
    return (await hasHealthConsent()) ? client.sync() : consentsOnly.sync()
  }

  const scheduler = createSyncScheduler({ ...dependencies.scheduler, run, canSync, onResult: recordParked })
  const stopAuth = backend?.auth.onChange(({ userId }) => {
    if (userId) scheduler.request('signedIn')
  })

  return {
    request: scheduler.request,
    onCheckInsChanged: (listener) => onTableChanged('checkins', listener),
    onTableChanged,
    deviceId,
    checkIns,
    foodDays,
    weeklyAnswers,
    periodicAnswers,
    focus,
    pullTables,
    outbox,
    syncNow: async () => {
      if (!(await canSync())) return 'notAllowed'
      const result = await run()
      await recordParked(result)
      return result
    },
    stop: () => {
      scheduler.stop()
      stopAuth?.()
    },
    scheduler,
  }
}
