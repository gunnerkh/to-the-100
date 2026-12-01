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
  type SyncOutboxRepository,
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
import { runLocalDataWipe, type PendingWipeSteps, type WipeMode } from './localDataWipe'
import { createOutboxAdapter, createSyncStoreAdapter, localSyncTables, pullTablesFor } from './syncAdapters'
import { createSyncScheduler, type SyncScheduler, type SyncSchedulerOptions, type SyncTrigger } from './syncScheduler'

/**
 * Tables with a local copy, pulled in every build (in platform-sync's order). `weekly_review_state` is local only.
 * `consents` comes first, so a second phone knows the user's AI logging decision before it pulls anything else.
 */
export const appPullTables: readonly SyncTable[] = ['consents', 'checkins', 'food_days', 'weekly_answers', 'periodic_answers', 'focus']

/**
 * The complement of `appPullTables`: local tables whose live rows (`deleted = 0`) never reach the server, so a sign-out
 * loses them and the warning counts them (architecture 5.3.3). Empty since `food_days` syncs (#65). Add a table here
 * when it stores user records before its sync exists; remove it when it joins `appPullTables`.
 */
export const localOnlyRecordTables: readonly string[] = []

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
  /**
   * The wipe steps that act outside this database (architecture 5.3.3): the wipe marker in secure storage, deleting the
   * database file and key, cancelling notifications. Without them `wipe` refuses. Sign-out comes from `backend.auth`.
   */
  localData?: Omit<PendingWipeSteps, 'signOut'>
  /** How long the last pass before a sign-out may take. Default 15 seconds. */
  signOutSyncLimitMs?: number
}

/**
 * Who the phone's database belongs to, for the signed-in account (architecture 5.3.3). `adopted`: it had no owner and
 * now belongs to this account (the first sign-in pushes everything queued before it). `bound`: it already belonged to
 * this account. `otherAccount`: it belongs to someone else; nothing syncs.
 */
export type AccountBinding = 'adopted' | 'bound' | 'otherAccount'

/** What the sign-out screen needs after the last pass: how many changes would be lost (parked ones included). */
export type SignOutCheck = { unsynced: number }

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
  /**
   * Called when a different account is signed in than the one this database belongs to (architecture 5.3.3), each
   * time sync is asked to run. The app shows "This phone has data from another account". Returns an unsubscribe.
   */
  onAccountMismatch: (listener: () => void) => () => void
  /** The database's owner compared with the signed-in account; binds an unowned database. `signedOut` without a session. */
  accountBinding: () => Promise<AccountBinding | 'signedOut'>
  /** One last pass (at most `signOutSyncLimitMs`, no error offline), then the count of changes a wipe would lose. */
  signOut: () => Promise<SignOutCheck>
  /**
   * Deletes everything of this account on the phone: stops sync, signs out on this phone, deletes the database and its
   * key, cancels notifications. The app must then drop every store it opened (`resetAppServices`) and start onboarding.
   * `keepSession` (the account mismatch screen) leaves the signed-in account signed in.
   */
  wipe: (mode?: WipeMode) => Promise<void>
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

/** The local database belongs to one account (architecture 5.3.3). Never resets cursors, never re-binds. */
export const bindAccount = async (state: SyncStateRepository, userId: string): Promise<AccountBinding> => {
  const owner = await state.get(syncedUserKey)
  if (owner === userId) return 'bound'
  if (owner !== null) return 'otherAccount'
  await state.set(syncedUserKey, userId)
  return 'adopted'
}

/**
 * The guard inside the RPC caller (architecture 5.3.3): every `sync_push` and `sync_pull` checks that the signed-in
 * account owns this database, so a session that changes during a pass cannot push one account's records to another.
 * A refusal looks like an auth error (401), which the transport already treats as not retryable.
 */
export const boundRpc =
  (rpc: RpcCaller, auth: Pick<AuthService, 'current'>, state: Pick<SyncStateRepository, 'get'>): RpcCaller =>
  async (fn, args) => {
    const [{ userId }, owner] = await Promise.all([auth.current(), state.get(syncedUserKey)])
    if (userId === null || userId !== owner) {
      return { data: null, error: { code: 'account_mismatch' }, status: 401 }
    }
    return rpc(fn, args)
  }

/**
 * The sign-out warning's count: outbox entries including parked ones (not product events), plus live rows of local
 * tables that do not sync yet (`localOnlyRecordTables`).
 */
export const countUnsynced = async (
  db: SqlDatabase,
  outbox: Pick<SyncOutboxRepository, 'unsyncedCount'>,
  localOnlyTables: readonly string[] = localOnlyRecordTables,
): Promise<number> => {
  let unsynced = await outbox.unsyncedCount()
  for (const table of localOnlyTables) {
    unsynced += (await db.getFirst<{ live: number }>(`SELECT count(*) AS live FROM "${table}" WHERE deleted = 0`))?.live ?? 0
  }
  return unsynced
}

const timedOut = Symbol('timedOut')

// Resolves with the task's result, or `timedOut` after the limit; the task itself keeps running.
const withinLimit = async <T>(task: Promise<T>, limitMs: number): Promise<T | typeof timedOut> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<typeof timedOut>((resolve) => {
    timer = setTimeout(() => resolve(timedOut), limitMs)
  })
  try {
    return await Promise.race([task, limit])
  } finally {
    clearTimeout(timer)
  }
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
  const { db, backend, hasHealthConsent, allowsProductEvents, appVersion, newId, now, localData } = dependencies
  const signOutSyncLimitMs = dependencies.signOutSyncLimitMs ?? 15_000
  const state = createSyncStateRepository(db)
  const checkIns = createCheckInRepository(db)
  const foodDays = createFoodDayRepository(db)
  const weeklyAnswers = createWeeklyAnswersRepository(db)
  const periodicAnswers = createPeriodicAnswersRepository(db)
  const focus = createFocusRepository(db)
  const outboxRepository = createSyncOutboxRepository(db)
  const outbox = createOutboxAdapter(outboxRepository)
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

  const mismatchListeners = new Set<() => void>()
  const rpc = backend ? boundRpc(backend.rpc, backend.auth, state) : null

  const client = rpc
    ? createSyncClient({
        transport: createSupabaseTransport(rpc),
        outbox,
        store,
        pullTables,
        retry: { isRetryable: isRetryableSyncError },
      })
    : null

  const consentsOnly = rpc
    ? createSyncClient({
        transport: createSupabaseTransport(rpc),
        outbox: consentsOnlyOutbox(outbox),
        store,
        pullTables: [],
        retry: { isRetryable: isRetryableSyncError },
      })
    : null

  const accountBinding = async (): Promise<AccountBinding | 'signedOut'> => {
    const userId = backend ? (await backend.auth.current()).userId : null
    return userId ? bindAccount(state, userId) : 'signedOut'
  }

  // Signed in as the database's owner (or adopting it), and either the health-data consent is on (everything syncs)
  // or consent decisions are waiting. Another account's session never syncs: no push, no pull, no cursor reset.
  const canSync = async (): Promise<boolean> => {
    if (!client) return false
    const binding = await accountBinding()
    if (binding === 'signedOut') return false
    if (binding === 'otherAccount') {
      mismatchListeners.forEach((listener) => listener())
      return false
    }
    return (await hasHealthConsent()) || (await consentsOnlyOutbox(outbox).size()) > 0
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

  // Passes started by `syncNow` (outside the scheduler), so the wipe can wait for them too.
  const directPasses = new Set<Promise<unknown>>()

  const syncNow = async (): Promise<SyncRunResult | 'notAllowed'> => {
    if (!(await canSync())) return 'notAllowed'
    const result = await run()
    await recordParked(result)
    return result
  }

  const trackedSyncNow = () => {
    const pass = syncNow()
    directPasses.add(pass)
    void pass.finally(() => directPasses.delete(pass)).catch(() => undefined)
    return pass
  }

  const stop = () => {
    scheduler.stop()
    stopAuth?.()
  }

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
    syncNow: trackedSyncNow,
    stop,
    scheduler,
    onAccountMismatch: (listener) => {
      mismatchListeners.add(listener)
      return () => {
        mismatchListeners.delete(listener)
      }
    },
    accountBinding,
    signOut: async () => {
      // Offline, refused or slow: the count below says what did not make it.
      await withinLimit(
        trackedSyncNow().catch(() => undefined),
        signOutSyncLimitMs,
      )
      return { unsynced: await countUnsynced(db, outboxRepository) }
    },
    wipe: async (mode = 'signOut') => {
      if (!localData) throw new Error('No local data wipe configured')
      await runLocalDataWipe(
        {
        ...localData,
        stopSync: async () => {
          stop()
          await scheduler.settled()
          // A sign-out pass that ran past its limit gets one more limit. After that the wipe goes on: the pass's next
          // request is refused once the session is gone (boundRpc) and its writes fail on the closed database.
          await withinLimit(Promise.allSettled([...directPasses]), signOutSyncLimitMs)
        },
        signOut: async () => {
          await backend?.auth.signOut()
        },
        },
        mode,
      )
    },
  }
}
