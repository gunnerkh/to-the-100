// Test helper only: nothing in the app imports this file.
import { createI18n } from '@tothe100/core-i18n'
import type { PillarId } from '@tothe100/core-scoring'
import {
  clearScoreChanges,
  createScoreSnapshotRepository,
  createSyncStateRepository,
  createWeeklyReviewStateRepository,
  isScoreNumberGone,
  keepStoredScoreChanges,
  noteScoringAnswers,
  readHealthEraseCount,
  readScoreChanges,
  setupAnswersCopiedKey,
  type CheckInAnswers,
  type HealthWeight,
  type ScoreSnapshotRecord,
  type SqlDatabase,
  type SqlParams,
} from '@tothe100/platform-storage'
import { toLocalDateKey, type Workout } from '@tothe100/platform-health'
import type { RpcCaller } from '@tothe100/platform-sync'
import { act, render } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createChangeSignal } from './changeSignal'
import { addDays } from './checkInAnswers'
import { createCheckInStore } from './checkInStore'
import { CheckInProvider, HomeScreen, OnboardingProvider, ProgressScreen, QuitPlanProvider, SavedReadingsProvider, WeeklyReviewProvider } from './components'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import type { HealthNumberEntryDependencies } from './healthNumberServices'
import { createHealthWeightService } from './healthWeight'
import { useCheckIn, useOnboarding, useWeeklyReview } from './hooks'
import { emptyAnswers, emptyBaseline, emptyTobacco, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createFakeHealthAdapter, createFakeServices, safeAreaMetrics } from './onboardingTestHarness'
import { createQuitPlanStore } from './quitPlanStore'
import { createSavedReadingsStore } from './savedReadings'
import { createScoreSnapshotStore, type ScoreSnapshotStoreDependencies } from './scoreSnapshots'
import {
  createAppSync,
  onAnyTableChanged,
  profileSyncTables,
  quitPlanSyncTables,
  setupAnswersSyncTables,
  weeklyReviewSyncTables,
  type AppSync,
} from './sync'
import { openTestDatabase } from './sync/testDatabase'
import { checkInAsStored } from './sync/checkInServerRules'
import { createWeeklyReviewStore, type WeeklyReviewStoreDependencies } from './weeklyReviewStore'
import { workoutsReadOn } from './workoutsTestHarness'

// Several phones of one account for the score history tests (scoring spec 8.1): the app's own stores, screens and sync on a
// real database each, one server between them, and a story that goes on over days. The app can be closed at any database
// call. The stores are opened as onboardingServices.ts opens them: a change there must be copied here.

/** The time of the story, for every phone and the server. */
const clock = { now: new Date(2026, 10, 20, 15, 0) }
/** From here on it is this check-in day, at 15:00. */
export const goTo = (day: string) => {
  clock.now = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 15, 0)
}

let ids = 0
export const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

// --- The server -------------------------------------------------------------------------------------------------------------

type Row = Record<string, unknown> & { id: string; deleted: boolean }
type Change = { op: 'insert' | 'update'; record: Row }

// `sync_natural_key`: one live row for each of these.
const naturalKeys: Record<string, readonly string[]> = {
  checkins: ['day'],
  food_days: ['day'],
  health_daily: ['day'],
  score_snapshots: ['day'],
  weekly_answers: ['week_start'],
  focus: ['week_start'],
  setup_answers: ['question'],
  review_days: ['from_day'],
  profile: [],
  tobacco: [],
  user_settings: [],
  health_number_settings: [],
}
// `private.tombstone_content_columns` of the tables these stories delete from.
const tombstoneContent: Record<string, Record<string, unknown>> = {
  health_daily: { weight_kg: null, weight_deleted: null },
  health_numbers: { number_type: null, value: null, value_secondary: null, unit: null, measured_on: null, in_target_range: null, source: null, saved_at: null, date_set_on: null },
  periodic_answers: { answer_type: null, answered_on: null, value: null, item_answers: null },
  score_snapshots: { score: null, measured_count: null, config_version: null, pillar_fractions: {} },
}

/**
 * The sync rules of the real server these stories need: `sync_push` (natural keys, a delete wins, the mark of a deleted
 * weight and of cleared sleep times stays) and `sync_pull`. The settle window is left out: every pull sees every row.
 */
const createServer = () => {
  const tables = new Map<string, Map<string, { row: Row; position: number }>>()
  let position = 0
  const rowsOf = (table: string) => {
    const rows = tables.get(table) ?? new Map<string, { row: Row; position: number }>()
    tables.set(table, rows)
    return rows
  }
  const write = (table: string, old: Row | undefined, sent: Row): Row => {
    // `tombstone_wins`
    if (old?.deleted) return old
    let row: Row = { ...old, ...sent, id: old?.id ?? sent.id }
    if (table === 'health_daily') {
      // `keep_weight_deleted`
      const isMarked = row.weight_deleted === true || old?.weight_deleted === true
      row = isMarked ? { ...row, day: old?.weight_deleted ? old.day : row.day, weight_kg: null, weight_deleted: true, deleted: false } : { ...row, weight_deleted: null }
    }
    if (table === 'checkins') {
      row = { ...checkInAsStored(old, sent), id: row.id }
      // `keep_saved_sleep_times`
      const hadTimes = old !== undefined && ((old.sleep_end ?? null) !== null || old.sleep_cleared === true)
      if (row.sleep_only_if_empty === true && hadTimes) row = { ...row, sleep_start: old.sleep_start, sleep_end: old.sleep_end }
      row = { ...row, sleep_only_if_empty: null, sleep_cleared: hadTimes && (row.sleep_end ?? null) === null ? true : null }
    }
    if (row.deleted) row = { ...row, ...tombstoneContent[table] }
    position += 1
    row.updated_at = new Date(clock.now.getTime() + position).toISOString()
    rowsOf(table).set(row.id, { row, position })
    return row
  }
  const push = (table: string, changes: readonly Change[]) => {
    const accepted: Row[] = []
    const dropped: string[] = []
    const rekeyed: { from_id: string; record: Row }[] = []
    const key = naturalKeys[table]
    for (const { op, record } of changes) {
      const known = rowsOf(table).get(record.id)?.row
      const sameKey = key && !record.deleted ? [...rowsOf(table).values()].find(({ row }) => !row.deleted && row.id !== record.id && key.every((column) => row[column] === record[column]))?.row : undefined
      if (known) accepted.push(write(table, known, record))
      else if (op === 'update') dropped.push(record.id)
      else if (sameKey) rekeyed.push({ from_id: record.id, record: write(table, sameKey, record) })
      else accepted.push(write(table, undefined, record))
    }
    return { accepted, rejected: [], dropped, rekeyed }
  }
  const pull = (table: string, cursor: string | null) => {
    const found = [...rowsOf(table).values()].filter((entry) => entry.position > Number(cursor ?? 0)).sort((a, b) => a.position - b.position)
    return { records: found.map(({ row }) => row), next_cursor: found.length > 0 ? String(found.at(-1)!.position) : cursor, has_more: false, held_back: false }
  }
  const rpc: RpcCaller = async (fn, args) => {
    // Through JSON, so no phone holds an object of the server.
    const answer = (data: unknown) => ({ data: JSON.parse(JSON.stringify(data)) as unknown, error: null })
    const table = String(args.p_table)
    if (fn === 'health_consent_floors') return answer([])
    if (fn === 'health_erase_status') return answer([{ epoch: 0, erased_at: null }])
    if (fn === 'sync_push') return answer(push(table, args.p_records as Change[]))
    if (fn === 'sync_pull') return answer(pull(table, args.p_cursor as string | null))
    throw new Error(`not in this server: ${fn}`)
  }
  return {
    rpc,
    /** How often a score, or its removal, was written. */
    scoreWrites: () => Math.max(0, ...[...rowsOf('score_snapshots').values()].map((entry) => entry.position)),
    liveWeights: () => [...rowsOf('health_daily').values()].filter(({ row }) => !row.deleted && row.weight_kg !== null).map(({ row }) => row.day),
  }
}
export type Server = ReturnType<typeof createServer>

// --- A phone ----------------------------------------------------------------------------------------------------------------

/** Its health app. Weights are only read when the phone is connected to it. `workouts`: left out, they are switched off. */
type HealthApp = { weights: HealthWeight[]; steps: number | null; sleeps: boolean; workouts?: readonly Workout[] }

export type Phone = { name: string; db: SqlDatabase; healthApp: HealthApp; server: Server }

const healthAdapterOf = ({ healthApp }: Phone) => ({
  ...createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
  readDailySteps: async (range: { dateKeys: readonly string[] }) => range.dateKeys.map((date) => ({ date, steps: healthApp.steps })),
  readSleepSegments: async (range: { dateKeys: readonly string[] }) =>
    healthApp.sleeps
      ? range.dateKeys.map((date) => ({ start: new Date(`${addDays(date, -1)}T23:00:00`), end: new Date(`${date}T06:30:00`), kind: 'asleep' as const, sourceId: 'watch' }))
      : [],
  canReadWeights: async () => true,
  readWeights: async () => healthApp.weights.map(({ day, kg }) => ({ date: day, kilograms: kg, measuredAt: new Date(`${day}T08:00:00`), sourceId: 'scale' })),
})

/** Asked before every statement: true closes the app there, and the open transaction is lost. */
export type CloseBefore = (sql: string, params: SqlParams) => boolean

// One run of the app on the phone's database. After `close` nothing of that run reaches the database any more, as when the
// phone ends the app: a promise that is still running can't write.
const openSession = (db: SqlDatabase, closeBefore: CloseBefore) => {
  const session = { isClosed: false }
  const check = (sql: string, params: SqlParams = []) => {
    statements += 1
    if (!session.isClosed && closeBefore(sql, params)) session.isClosed = true
    if (session.isClosed) throw new Error('the app is closed')
  }
  const wrap = (inner: SqlDatabase): SqlDatabase => ({
    ...inner,
    execute: async (sql) => {
      check(sql)
      return inner.execute(sql)
    },
    run: async (sql, params) => {
      check(sql, params)
      return inner.run(sql, params)
    },
    getAll: async (sql, params) => {
      check(sql, params)
      return inner.getAll(sql, params)
    },
    getFirst: async (sql, params) => {
      check(sql, params)
      return inner.getFirst(sql, params)
    },
    transaction: async (task) => {
      check('BEGIN')
      return inner.transaction(async (transaction) => {
        await task(wrap(transaction))
        check('COMMIT')
      })
    },
  })
  return { session, db: wrap(db) }
}

// Statements of every phone so far. A run of quiet ticks means that all loads and writes are done.
let statements = 0
const quietTicks = 4
const settle = async () => {
  let quiet = 0
  for (let tick = 0; quiet < quietTicks; tick += 1) {
    if (tick > 1000) throw new Error('the app never comes to rest')
    const before = statements
    await act(async () => new Promise((resolve) => setTimeout(resolve, 5)))
    quiet = statements === before ? quiet + 1 : 0
  }
}

type Screens = { home?: boolean; progress?: boolean }
export type OpenApp = {
  checkIn: () => ReturnType<typeof useCheckIn>
  weekly: () => ReturnType<typeof useWeeklyReview>
  answer: (day: string, change: Partial<CheckInAnswers>) => Promise<void>
  /** Profile's Delete for a weight or waist the person typed. */
  deleteTyped: (type: 'weight' | 'waist', day: string) => Promise<void>
  /** Profile's Delete for a weight from the health app. */
  deleteFromHealthApp: (day: string) => Promise<boolean>
  setHeight: (heightCm: number | null) => Promise<void>
  /** What `createHealthNumberEntryServices` needs, so a test saves, changes and deletes readings with the app's own functions. */
  entry: HealthNumberEntryDependencies
  /** Runs this and waits until the app is at rest. */
  run: (work: () => Promise<unknown>) => Promise<void>
  /** One sync pass with everything the app does after it, and one more for what that wrote. */
  sync: () => Promise<void>
  isClosed: () => boolean
}

let closeOpenApp: (() => Promise<void>) | null = null
/** Ends the app that is open, if there is one. */
export const closeApp = async () => {
  await closeOpenApp?.()
  closeOpenApp = null
}

const never = { setTimeout: () => 0 as unknown as ReturnType<typeof setTimeout>, clearTimeout: () => undefined }

/** Opens the app on this phone, offline until `sync`. One app is open at a time: another one is closed first. */
export const openApp = async (phone: Phone, { closeBefore = () => false, screens = {} }: { closeBefore?: CloseBefore; screens?: Screens } = {}): Promise<OpenApp> => {
  await closeApp()
  const now = () => clock.now
  const { session, db } = openSession(phone.db, closeBefore)
  // A pass runs only when the story says so: no timer ever starts one.
  const sync: AppSync = await createAppSync({
    db,
    backend: { auth: createSwitchableAuth('user-1'), rpc: phone.server.rpc },
    hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(),
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    scheduler: { timers: never },
  })
  const { deviceId } = sync
  const eraseCount = () => readHealthEraseCount(db)
  const isSetupCopied = async () => (await createSyncStateRepository(db).get(setupAnswersCopiedKey)) !== null
  const weightChanges = createChangeSignal()
  const readingChanges = createChangeSignal()
  const healthAdapter = healthAdapterOf(phone)
  const healthWeight = createHealthWeightService({
    adapter: healthAdapter,
    gate: (inner) => inner,
    readFloor: sync.healthImportFloor,
    hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(),
    readHealthEraseCount: eraseCount,
    repository: sync.healthWeights,
    now,
    newId,
    deviceId,
    onChanged: weightChanges.notify,
  })
  const scoreDependencies: ScoreSnapshotStoreDependencies = {
    now,
    newId,
    deviceId,
    readHealthImportFloor: sync.healthImportFloor,
    hasFinishedFirstPull: sync.hasFinishedFirstPull,
    readStoredHealthImportSince: sync.storedHealthImportSince,
    onFirstPullFinished: sync.onFirstPullFinished,
    isScoreNumberGone: () => isScoreNumberGone(db),
    isSetupCopied,
    noteScoringAnswers: (values, options) => noteScoringAnswers(db, values, options),
    scoreChanges: {
      read: () => readScoreChanges(db),
      keepStored: (seen) => keepStoredScoreChanges(db, seen),
      clear: (seen) => clearScoreChanges(db, seen),
    },
  }
  const healthEraseCount = await eraseCount()
  const weeklyDependencies: WeeklyReviewStoreDependencies = {
    now,
    newId,
    deviceId,
    onExternalChange: (listener) => {
      const unsubscribes = [onAnyTableChanged(sync, [...weeklyReviewSyncTables, ...profileSyncTables])(listener), weightChanges.subscribe(listener)]
      return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
    },
    onHealthErased: sync.onHealthErased,
    healthEraseCount,
    readHealthEraseCount: eraseCount,
    readScoreChanges: () => readScoreChanges(db),
    isSetupCopied,
  }
  const { workouts } = phone.healthApp
  const services = createFakeServices({
    now,
    healthAdapter,
    readWorkouts: workouts && (async (at) => workoutsReadOn(toLocalDateKey(at), workouts)),
    readLatestWeight: healthWeight.readLatest,
    deleteHealthWeight: healthWeight.deleteWeight,
  })
  const latest: { checkIn?: ReturnType<typeof useCheckIn>; weekly?: ReturnType<typeof useWeeklyReview>; account?: ReturnType<typeof useOnboarding> } = {}
  const Probe = () => {
    latest.checkIn = useCheckIn()
    latest.weekly = useWeeklyReview()
    latest.account = useOnboarding()
    return null
  }
  const i18n = createI18n({ language: 'en' })
  const Providers = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={i18n}>
        <OnboardingProvider
          openStore={async () =>
            createOnboardingStore(openOnboardingRepository(db, { onRecordChanged: sync.onRecordChanged }), {
              now,
              newId,
              region: 'GB',
              language: () => 'en',
              profile: sync.profile,
              deviceId,
              onProfileChanged: onAnyTableChanged(sync, profileSyncTables),
              setupAnswers: sync.setupAnswers,
              onSetupAnswersChanged: onAnyTableChanged(sync, setupAnswersSyncTables),
              readHealthEraseCount: eraseCount,
            })
          }
          services={services}
        >
          <WeeklyReviewProvider
            openStore={async () =>
              createWeeklyReviewStore(
                { weeklyAnswers: sync.weeklyAnswers, periodicAnswers: sync.periodicAnswers, healthWeights: sync.healthWeights, focus: sync.focus, state: createWeeklyReviewStateRepository(db) },
                weeklyDependencies,
              )
            }
          >
            <QuitPlanProvider openStore={async () => createQuitPlanStore(sync.tobacco, sync.checkIns, { now, newId, deviceId, onExternalChange: onAnyTableChanged(sync, quitPlanSyncTables) })}>
              <SavedReadingsProvider
                openStore={async () =>
                  createSavedReadingsStore(
                    { readings: sync.healthNumbers, settings: sync.healthNumberSettings },
                    {
                      readScoreChanges: () => readScoreChanges(db), readHealthEraseCount: eraseCount,
                      onExternalChange: (listener) => {
                        const unsubscribes = [readingChanges.subscribe(listener), onAnyTableChanged(sync, ['health_numbers', 'health_number_settings'])(listener)]
                        return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
                      },
                    },
                  )
                }
              >
                <CheckInProvider
                  openStore={async () =>
                    createCheckInStore(sync.checkIns, {
                      healthEraseCount,
                      readHealthEraseCount: eraseCount,
                      now,
                      newId,
                      deviceId,
                      onExternalChange: sync.onCheckInsChanged,
                      onHealthErased: sync.onHealthErased,
                      scoreSnapshots: createScoreSnapshotStore(sync.scoreSnapshots, scoreDependencies),
                    })
                  }
                >
                  {children}
                </CheckInProvider>
              </SavedReadingsProvider>
            </QuitPlanProvider>
          </WeeklyReviewProvider>
        </OnboardingProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )
  const view = await render(
    <Providers>
      <Probe />
      {screens.home ? <HomeScreen onOpen={jest.fn()} /> : null}
      {screens.progress ? <ProgressScreen onOpen={jest.fn()} refreshKey={0} /> : null}
    </Providers>,
  )
  closeOpenApp = async () => {
    session.isClosed = true
    sync.stop()
    await view.unmount()
  }
  await settle()
  const pass = async () => {
    let result: Awaited<ReturnType<AppSync['syncNow']>> | undefined
    await act(async () => {
      result = await sync.syncNow()
    })
    if (result === undefined || result === 'notAllowed' || result.status !== 'complete') throw new Error(`${phone.name}: the sync pass did not finish`)
    await settle()
  }
  return {
    checkIn: () => latest.checkIn!,
    weekly: () => latest.weekly!,
    answer: async (day, change) => {
      await act(async () => latest.checkIn!.answer(day, change))
      await settle()
    },
    deleteTyped: async (type, day) => {
      const typed = latest.weekly!.data.periodic.find(({ answerType, answeredOn }) => answerType === type && answeredOn === day)
      if (!typed) throw new Error(`${phone.name}: no ${type} on ${day}`)
      await act(async () => void (await latest.weekly!.deletePeriodic(typed)))
      await settle()
    },
    deleteFromHealthApp: async (day) => {
      let isDeleted = false
      await act(async () => {
        isDeleted = await services.deleteHealthWeight!(day)
      })
      await settle()
      return isDeleted
    },
    setHeight: async (heightCm) => {
      await act(async () => void (await latest.account!.editProfile({ heightCm })))
      await settle()
    },
    entry: { readings: sync.healthNumbers, settings: sync.healthNumberSettings, now, newId, deviceId, onSaved: readingChanges.notify, openUrl: async () => undefined },
    run: async (work) => {
      await act(async () => void (await work()))
      await settle()
    },
    sync: async () => {
      await pass()
      await pass()
    },
    isClosed: () => session.isClosed,
  }
}

// --- The account ------------------------------------------------------------------------------------------------------------

export const setupDay = '2026-11-20'
export const today = '2026-12-02'

// Smoke-free, Family and friends and Alcohol from setup, Food and Mood from the check-ins: 5 areas, one too few for a score.
// A weight or waist adds Body, "purpose" adds Purpose, and Health adds Activity and Sleep.
const setupAnswers: OnboardingAnswers = {
  ...emptyAnswers,
  profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, wheelchair: false },
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  alcohol: 'yes',
}

type PhoneSetup = { isConnected?: boolean; healthApp?: Partial<HealthApp>; setUpOn?: Date }

/** One account. The first phone brings the check-ins; the others get them with their first sync. */
export const createAccount = () => {
  const server = createServer()
  let phoneCount = 0
  /** A phone with setup finished on 20 November, or on `setUpOn`, not synced yet. */
  const addPhone = async (name: string, { isConnected = false, healthApp = {}, setUpOn = new Date(2026, 10, 20, 9, 0) }: PhoneSetup = {}): Promise<Phone> => {
    phoneCount += 1
    const phone: Phone = { name, db: await openTestDatabase(), healthApp: { weights: [], steps: null, sleeps: false, ...healthApp }, server }
    const setupAt = setUpOn.toISOString()
    const options = { updatedAt: setupAt, newId }
    await storeHealthDecision(phone.db, { recordedAt: setupAt })
    await openOnboardingRepository(phone.db).saveState({
      currentStep: 'save',
      answers: serializeAnswers({ ...setupAnswers, healthConnection: isConnected ? 'connected' : null }),
      completedAt: setupAt,
      updatedAt: setupAt,
    })
    const sync = await createAppSync({ db: phone.db, backend: null, hasHealthConsent: async () => true, allowsProductEvents: async () => false, appVersion: '1.0.0', newId, now: () => clock.now })
    const { weightKg: _setupWeight, ...profile } = setupAnswers.profile
    await sync.profile.save(profile, options)
    if (phoneCount === 1) {
      for (let day = addDays(setupDay, -29); day <= today; day = addDays(day, 1)) {
        await sync.checkIns.saveAnswers(day, { mood: 3, drinks: 1, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }, options)
      }
    }
    sync.stop()
    return phone
  }
  return { server, addPhone }
}

/** An answer typed on this phone on `day`, before the app is opened there. */
export const typeAnswer = async ({ db }: Phone, answerType: 'weight' | 'waist' | 'purpose', day: string, value: number) => {
  const sync = await createAppSync({ db, backend: null, hasHealthConsent: async () => true, allowsProductEvents: async () => false, appVersion: '1.0.0', newId, now: () => clock.now })
  await sync.periodicAnswers.saveAnswer({ answerType, answeredOn: day, value, itemAnswers: answerType === 'purpose' ? [4, 4] : null }, { updatedAt: new Date(`${day}T12:00:00`).toISOString(), newId, deviceId: sync.deviceId })
  sync.stop()
}

// --- What is stored ---------------------------------------------------------------------------------------------------------

/** The stored daily scores of a phone, by day, without the technical columns. */
export type Scores = Record<string, Pick<ScoreSnapshotRecord, 'score' | 'measuredCount' | 'pillarFractions'>>
export const scoresOn = async ({ db }: Phone, { untilDay = '2026-12-31' } = {}): Promise<Scores> =>
  Object.fromEntries(
    (await createScoreSnapshotRepository(db).listScoreSnapshots('2026-01-01', untilDay)).map(({ day, score, measuredCount, pillarFractions }) => [day, { score, measuredCount, pillarFractions }]),
  )
export const pastScoresOn = (phone: Phone) => scoresOn(phone, { untilDay: addDays(today, -1) })
export const areasOn = async (phone: Phone, day: string): Promise<PillarId[]> => Object.keys((await scoresOn(phone))[day]?.pillarFractions ?? {}) as PillarId[]

// --- The stories --------------------------------------------------------------------------------------------------------------

// Wednesday 2 December 2026. The app was opened on setup day and three later days; the others have no score and must stay empty.
export const beforeWeight = '2026-11-26'
export const weighed = '2026-11-27'
// Sunday, the review day: its score is the week's score in Progress.
export const reviewDay = '2026-11-29'
export const yesterday = addDays(today, -1)
export const daysWithBody = [reviewDay, yesterday]

type Measure = 'typedWeight' | 'waist' | 'healthAppWeight'
type Seed = {
  measure: Measure
  /** Seven areas with Body, so a day without Body still has a score. False: six, so it has none. */
  hasPurpose?: boolean
  phoneA?: Parameters<ReturnType<typeof createAccount>['addPhone']>[1]
  phoneB?: Parameters<ReturnType<typeof createAccount>['addPhone']>[1]
}

export const openAndSync = async (phone: Phone, options: Parameters<typeof openApp>[1] = {}) => {
  const app = await openApp(phone, options)
  await app.sync()
  return app
}

/** Two phones with the same past scores, all synced. Phone A was used on every day with a score; B is opened today. */
export const seed = async ({ measure, hasPurpose = true, phoneA = {}, phoneB = {} }: Seed) => {
  goTo(setupDay)
  const { server, addPhone } = createAccount()
  const a = await addPhone('phone A', { isConnected: measure === 'healthAppWeight', ...phoneA })
  const b = await addPhone('phone B', phoneB)
  if (hasPurpose) await typeAnswer(a, 'purpose', setupDay, 8)
  await openAndSync(a)
  await openAndSync(b)
  goTo(beforeWeight)
  await openAndSync(a)
  goTo(weighed)
  if (measure === 'healthAppWeight') a.healthApp.weights = [...a.healthApp.weights, { day: weighed, kg: 95 }]
  if (measure === 'typedWeight') await typeAnswer(a, 'weight', weighed, 95)
  if (measure === 'waist') await typeAnswer(a, 'waist', weighed, 95)
  for (const day of [reviewDay, yesterday, today]) {
    goTo(day)
    await openAndSync(a)
  }
  await openAndSync(b)
  await closeApp()
  const before = await pastScoresOn(a)
  // The story starts from what it says: Body on the days after the weight, and no score on the days nobody opened the app.
  expect(Object.keys(before)).toEqual(hasPurpose ? [setupDay, beforeWeight, ...daysWithBody] : daysWithBody)
  for (const day of daysWithBody) expect(before[day]!.pillarFractions.body).toEqual(expect.any(Number))
  expect(await pastScoresOn(b)).toEqual(before)
  return { a, b, server, before }
}

/** Each phone is used until both have everything, then once more: that changes no score, here or on the server. */
export const expectSettled = async (a: Phone, b: Phone, server: Server): Promise<Scores> => {
  for (const phone of [a, b, a]) await openAndSync(phone)
  await closeApp()
  const scores = await scoresOn(a)
  expect(await scoresOn(b)).toEqual(scores)
  const writes = server.scoreWrites()
  for (const phone of [b, a, b]) await openAndSync(phone)
  await closeApp()
  expect(await scoresOn(a)).toEqual(scores)
  expect(await scoresOn(b)).toEqual(scores)
  expect(server.scoreWrites()).toBe(writes)
  return scores
}

export const withoutBody = ({ pillarFractions }: Scores[string]) => {
  const { body: _body, ...rest } = pillarFractions
  return rest
}

/** Body is gone from both days, B's late answers count, and nothing else changed. */
export const expectOnlyBodyGone = (before: Scores, after: Scores) => {
  for (const day of daysWithBody) {
    const { mood, ...others } = after[day]!.pillarFractions
    const { mood: moodBefore, ...othersBefore } = withoutBody(before[day]!)
    expect(others).toEqual(othersBefore)
    expect(mood).toBeGreaterThan(moodBefore!)
  }
}

export type Deletion = [name: string, measure: Measure, deleteOn: (phone: Phone) => Promise<OpenApp>]
export const typedWeightDeleted: Deletion = [
  'a typed weight is deleted',
  'typedWeight',
  async (phone) => {
    const app = await openApp(phone)
    await app.deleteTyped('weight', weighed)
    return app
  },
]
export const goneFromHealthApp: Deletion = [
  'a weight is gone from the health app',
  'healthAppWeight',
  async (phone) => {
    phone.healthApp.weights = []
    return openApp(phone)
  },
]
export const waistDeleted: Deletion = [
  'a waist is deleted',
  'waist',
  async (phone) => {
    const app = await openApp(phone)
    await app.deleteTyped('waist', weighed)
    return app
  },
]
/** Each way a weight from the health app can go. */
export const healthAppDeletions: Deletion[] = [
  goneFromHealthApp,
  [
    'a weight is gone from the health app, with a newer one in the same reading',
    'healthAppWeight',
    async (phone) => {
      phone.healthApp.weights = [{ day: today, kg: 70 }]
      return openApp(phone)
    },
  ],
  [
    'a weight from the health app is deleted in our app',
    'healthAppWeight',
    async (phone) => {
      const app = await openApp(phone)
      expect(await app.deleteFromHealthApp(weighed)).toBe(true)
      return app
    },
  ],
]
export const orders = ['the phone with the deletion', 'the other phone'] as const
export const inBothOrders = (cases: readonly Deletion[]) =>
  cases.flatMap(([name, measure, deleteOn]) => orders.map((first) => [name, first, measure, deleteOn] as const))

/** A deletes offline, while B, offline too, works both days with Body out again. Then they upload in this order. */
export const deleteWhileOtherPhoneRewrites = async (a: Phone, b: Phone, deleteOn: Deletion[2], first: (typeof orders)[number]) => {
  const other = await openApp(b)
  // Yesterday is scored again at every start; the older day only because of the deletion.
  for (const day of daysWithBody) {
    await other.answer(day, { mood: 5 })
    expect(await areasOn(b, day)).toContain('body')
  }
  await deleteOn(a)
  for (const phone of first === orders[0] ? [a, b] : [b, a]) await openAndSync(phone)
}

/** Two phones for stories of other areas: phone A is opened and synced on each of these days, after `onDay`; B on the last one. */
export const seedDays = async (days: readonly string[], { hasPurpose = true, onDay = async () => undefined }: { hasPurpose?: boolean; onDay?: (day: string, app: OpenApp) => Promise<unknown> } = {}) => {
  goTo(setupDay)
  const { server, addPhone } = createAccount()
  const a = await addPhone('phone A')
  const b = await addPhone('phone B')
  if (hasPurpose) await typeAnswer(a, 'purpose', setupDay, 8)
  await openAndSync(a)
  await openAndSync(b)
  for (const day of days) {
    goTo(day)
    const app = await openApp(a)
    await onDay(day, app)
    await app.sync()
  }
  await openAndSync(b)
  await closeApp()
  const before = await pastScoresOn(a)
  expect(await pastScoresOn(b)).toEqual(before)
  return { a, b, server, addPhone, before }
}

const writesScore = (sql: string) => /^\s*(INSERT INTO|UPDATE) score_snapshots/.test(sql)
/** Closes the app before the first score is written after a statement like this. */
export const beforeScoresAfter = (isTrigger: CloseBefore): CloseBefore => {
  let isTriggered = false
  return (sql, params) => {
    isTriggered ||= isTrigger(sql, params)
    return isTriggered && writesScore(sql)
  }
}
/** Something was added to the list of changes the past scores follow. */
export const addsToList: CloseBefore = (sql, params) => sql.startsWith('INSERT INTO sync_state') && params.includes('scoreSnapshots.changes')
