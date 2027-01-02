import {
  consentsHaveMorePagesKey,
  putStorableRecords,
  isConsentMarketSetting,
  type CheckInRepository,
  type CheckInSyncRecord,
  type ConsentSyncRecord,
  type ConsentLanguage,
  type ConsentSyncRepository,
  type FoodDayRepository,
  type FocusDaysRepository,
  type FoodDaySyncRecord,
  type HealthNumberSettingsRepository,
  type HealthNumbersRepository,
  type HealthWeightRepository,
  type ProfileRepository,
  type ReviewDaysRepository,
  type ScoreSnapshotRepository,
  type SetupAnswersRepository,
  type SqlDatabase,
  type SyncOutboxEntry,
  type SyncOutboxRepository,
  type SyncStateRepository,
  type TobaccoRepository,
  type UserSettingsRepository,
  type UserSettingsSyncRecord,
} from '@tothe100/platform-storage'
import {
  setupAnswerChoices,
  syncTables,
  toFocusDaySyncRecord,
  toHealthDailySyncRecord,
  toHealthNumberSettingsSyncRecord,
  toHealthNumberSyncRecord,
  toProfileSyncRecord,
  toReviewDaySyncRecord,
  toScoreSnapshotSyncRecord,
  toSetupAnswerSyncRecord,
  toTobaccoSyncRecord,
  type Outbox,
  type OutboxEntry,
  type SentEntry,
  type SetupQuestion,
  type SyncRecord,
  type SyncStore,
  type SyncTable,
} from '@tothe100/platform-sync'
import type { TableSyncRepository } from './tableSync'
import {
  toFocusSyncRecord,
  toPeriodicAnswerSyncRecord,
  toWeeklyAnswersSyncRecord,
  type WeeklySyncRepositories,
} from './weeklySync'

// platform-storage keeps the SQL, platform-sync the rules; platform packages cannot import each other, so the
// app joins them here.

const knownTables: ReadonlySet<string> = new Set(syncTables)

const isSyncTable = (table: string): table is SyncTable => knownTables.has(table)

const toOutboxEntry = (entry: SyncOutboxEntry): OutboxEntry[] =>
  // A table this app version does not know stays queued but is never pushed.
  isSyncTable(entry.table) ? [{ ...entry, table: entry.table }] : []

export const createOutboxAdapter = (repository: SyncOutboxRepository): Outbox => ({
  enqueue: (table, record, operation, serverStamp) => repository.enqueue(table, { ...record }, operation, serverStamp),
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
export const toCheckInSyncRecord = (record: SyncRecord): CheckInSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const day = stringOrNull(fields.day)
  if (!day) return null
  return {
    id: record.id,
    updatedAt: record.updatedAt,
    deleted: record.deleted,
    deviceId: record.deviceId,
    day,
    mood: numberOrNull(fields.mood),
    moodTags: listOrNull(fields.moodTags),
    rested: numberOrNull(fields.rested),
    drinks: numberOrNull(fields.drinks),
    // RF-267. Without the mark, the number is somebody's answer.
    drinksFromLog: fields.drinksFromLog === true ? true : null,
    smokeFree: booleanOrNull(fields.smokeFree),
    goodGroups: listOrNull(fields.goodGroups),
    limitAnswer: booleanOrNull(fields.limitAnswer),
    limitGroups: listOrNull(fields.limitGroups),
    extras: listOrNull(fields.extras),
    // Architecture 5.3.4 decision 9. A server without the column sends nothing: not done.
    doneAt: stringOrNull(fields.doneAt),
    // RF-210 part S. A server without the columns sends neither, which isn't the same as "no times": the phone keeps its own.
    ...(fields.sleepStart === undefined || fields.sleepEnd === undefined
      ? {}
      : { sleepStart: stringOrNull(fields.sleepStart), sleepEnd: stringOrNull(fields.sleepEnd) }),
    ...(fields.sleepCleared === true ? { sleepCleared: true } : {}),
    // Only in this phone's own change (RF-312): what it sent, or what moves onto the server's row.
    ...(typeof fields.drinksSeen === 'number' ? { drinksSeen: fields.drinksSeen } : {}),
    ...(Array.isArray(fields.logGoodGroups) ? { logGoodGroups: listOrNull(fields.logGoodGroups) } : {}),
    ...(Array.isArray(fields.logLimitGroups) ? { logLimitGroups: listOrNull(fields.logLimitGroups) } : {}),
  }
}

const consentLanguages: readonly ConsentLanguage[] = ['en', 'az', 'ja']

/**
 * A consent decision from the server's append-only `consents`. Rows without the decision fields are not stored.
 * Purpose stays the server's snake_case name here; platform-storage turns it into the app's name when it stores it.
 */
export const toConsentSyncRecord = (record: SyncRecord): ConsentSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const purpose = stringOrNull(fields.purpose)
  const consentVersion = stringOrNull(fields.consentVersion)
  const granted = booleanOrNull(fields.granted)
  const decidedAt = stringOrNull(fields.decidedAt)
  // A language this app doesn't know is kept as unknown.
  const language = consentLanguages.find((known) => known === fields.language) ?? null
  if (!purpose || !consentVersion || granted === null || !decidedAt) return null
  return {
    id: record.id,
    updatedAt: record.updatedAt,
    deleted: record.deleted,
    deviceId: record.deviceId,
    purpose,
    item: stringOrNull(fields.item),
    consentVersion,
    granted,
    decidedAt,
    language,
    // As text: a JS Date would cut the six decimals.
    phoneDecidedAt: stringOrNull(fields.phoneDecidedAt),
    madeAfter: stringOrNull(fields.madeAfter),
    orderUnknownWith: stringOrNull(fields.orderUnknownWith),
  }
}

/** The consent market row (`user_settings`, architecture 13.4). A row without a market this app knows is not stored. */
export const toUserSettingsSyncRecord = (record: SyncRecord): UserSettingsSyncRecord | null => {
  const fields: Record<string, unknown> = record
  if (!isConsentMarketSetting(fields.consentMarket)) return null
  return {
    id: record.id,
    updatedAt: record.updatedAt,
    deleted: record.deleted,
    deviceId: record.deviceId,
    consentMarket: fields.consentMarket,
  }
}

const foodSources: readonly NonNullable<FoodDaySyncRecord['source']>[] = ['tap', 'photo', 'voice']

/**
 * A food day from the server. Records without a day, and live records without a known source, are not stored. A
 * tombstone keeps no content (architecture 5.3.5): it is stored with no groups and a null source, whatever it carries.
 */
export const toFoodDaySyncRecord = (record: SyncRecord): FoodDaySyncRecord | null => {
  const fields: Record<string, unknown> = record
  const day = stringOrNull(fields.day)
  if (!day) return null
  if (record.deleted) {
    return { id: record.id, updatedAt: record.updatedAt, deleted: true, deviceId: record.deviceId, day, goodGroups: [], limitGroups: [], source: null }
  }
  const source = foodSources.find((known) => known === fields.source)
  if (!source) return null
  return {
    id: record.id,
    updatedAt: record.updatedAt,
    deleted: record.deleted,
    deviceId: record.deviceId,
    day,
    goodGroups: listOrNull(fields.goodGroups) ?? [],
    limitGroups: listOrNull(fields.limitGroups) ?? [],
    source,
    // RF-267. A server without the column sends nothing, which isn't "no".
    ...(typeof fields.severalPhones === 'boolean' ? { severalPhones: fields.severalPhones } : {}),
  }
}

/** One table with a local copy, typed on the wire side so tables with different record shapes sit in one map. */
export type LocalSyncTable = {
  getSyncRecords: (ids: readonly string[]) => Promise<ReadonlyMap<string, SyncRecord>>
  /** Converts pulled or merged records to the table's shape (dropping ones it cannot hold) and writes them. */
  putWireRecords: (records: readonly SyncRecord[]) => Promise<void>
  markDeleted: (ids: readonly string[]) => Promise<void>
  removeRecords: (ids: readonly string[], options?: { mergeInto?: string }) => Promise<void>
  listIds: () => Promise<readonly string[]>
  /** SyncStore `markSent`. */
  markSent?: (entries: readonly SentEntry[]) => Promise<void>
}

export type LocalSyncTables = Partial<Record<SyncTable, LocalSyncTable>>

/**
 * Joins a repository with its wire conversion. `fromWire` returns null for a record the table cannot hold. A repository may
 * read a waiting record with only the fields that change (health_number_settings, profile, weekly_answers and tobacco: RF-251, RF-252, RF-321, RF-326).
 */
export const localSyncTable = <TRecord extends SyncRecord>(
  repository: Omit<TableSyncRepository<TRecord>, 'getSyncRecords'> & Pick<LocalSyncTable, 'getSyncRecords'>,
  fromWire: (record: SyncRecord) => TRecord | null,
): LocalSyncTable => ({
  getSyncRecords: (ids) => repository.getSyncRecords(ids),
  putWireRecords: (records) => repository.putSyncRecords(records.map(fromWire).filter((record): record is TRecord => record !== null)),
  markDeleted: (ids) => repository.markDeleted(ids),
  removeRecords: (ids, options) => repository.removeRecords(ids, options),
  listIds: () => repository.listIds(),
})

const setupQuestionIds = Object.keys(setupAnswerChoices) as SetupQuestion[]

/**
 * The setup answers (RF-210). A live answer this app doesn't know (a newer app's) isn't stored, but it is remembered, so
 * the one-time copy never sends this phone's older answer over it.
 */
const setupAnswersLocalTable = (repository: SetupAnswersRepository): LocalSyncTable => {
  const table = localSyncTable(repository, toSetupAnswerSyncRecord)
  return {
    ...table,
    putWireRecords: async (records) => {
      for (const question of setupQuestionIds) {
        const live = records.filter((record) => !record.deleted && (record as Record<string, unknown>).question === question)
        if (live.length > 0) await repository.setUnknownAnswer(question, live.some((record) => toSetupAnswerSyncRecord(record) === null))
      }
      await table.putWireRecords(records)
    },
  }
}

/** The review days (RF-210). A live day this app doesn't know isn't stored, but remembered, as for the setup answers. */
const reviewDaysLocalTable = (repository: ReviewDaysRepository): LocalSyncTable => {
  const table = localSyncTable(repository, toReviewDaySyncRecord)
  return {
    ...table,
    putWireRecords: async (records) => {
      if (records.some((record) => !record.deleted && toReviewDaySyncRecord(record) === null)) await repository.markUnknownDay()
      await table.putWireRecords(records)
    },
  }
}

/**
 * The tables this app keeps locally: the consent market, consents, check-ins, food days, the weekly review tables
 * (not its local state), the tobacco row (the quit plan), the profile, the health numbers, the daily
 * score, the setup answers, the review days and the weight from the health app.
 */
export const localSyncTables = ({
  userSettings,
  consents,
  checkIns,
  foodDays,
  weekly,
  tobacco,
  profile,
  focusDays,
  healthNumbers,
  healthNumberSettings,
  scoreSnapshots,
  setupAnswers,
  reviewDays,
  healthWeights,
}: {
  /** The consent market row; syncs without the health-data consent (platform-storage createUserSettingsRepository). */
  userSettings?: UserSettingsRepository
  /** Append-only history: pulled decisions are added, never edited (platform-storage createConsentSyncRepository). */
  consents?: ConsentSyncRepository
  checkIns: CheckInRepository
  foodDays: FoodDayRepository
  weekly: WeeklySyncRepositories
  /**
   * The tobacco answer and the quit plan (architecture 6.3): one live row per user (natural key `{}`, like `profile`).
   * platform-sync's `toTobaccoSyncRecord` drops a row this app cannot hold (an unknown status, a plan without a date).
   */
  tobacco?: TobaccoRepository
  /**
   * The profile (RF-89): one live row per user (natural key `{}`), pulled first like `tobacco`. platform-sync's
   * `toProfileSyncRecord` drops a row this app cannot hold (an unknown sex or language, a value outside the server's
   * limits), so the local row stays as it was.
   */
  profile?: ProfileRepository
  /** The counted focus days (architecture 5.3.6): a health table, edit mode, no natural key. */
  focusDays?: FocusDaysRepository
  /** The readings (architecture 5.3.7): a health table, edit mode, no natural key. */
  healthNumbers?: HealthNumbersRepository
  /** "Leave blood sugar out" and the remembered units: a health table, one live row (natural key `{}`). */
  healthNumberSettings?: HealthNumberSettingsRepository
  /**
   * The daily score (RF-23): a health table, edit mode, natural key `{day}`. platform-sync's `toScoreSnapshotSyncRecord`
   * drops a row this app cannot hold (an unknown pillar, a value out of range).
   */
  scoreSnapshots?: ScoreSnapshotRepository
  /** The alcohol answer and the main focus (RF-210): a health table, natural key `{question}`. */
  setupAnswers?: SetupAnswersRepository
  /** The weekly review day (RF-210): a setting, natural key `{fromDay}`. */
  reviewDays?: ReviewDaysRepository
  /** The weight from the health app (architecture 5.3.4, H4): a health table, natural key `{day}`, weight columns only. */
  healthWeights?: HealthWeightRepository
}): LocalSyncTables => ({
  ...(userSettings ? { user_settings: localSyncTable(userSettings, toUserSettingsSyncRecord) } : {}),
  ...(consents ? { consents: localSyncTable(consents, toConsentSyncRecord) } : {}),
  checkins: {
    ...localSyncTable(checkIns, toCheckInSyncRecord),
    markSent: (entries) =>
      checkIns.markSent(
        entries.flatMap(({ record: pushed, sequence, stored }) => {
          const record = toCheckInSyncRecord(pushed)
          // A server without the sleep columns took the other answers only: these times aren't in the account.
          return record ? [{ record, sequence, tookSleepTimes: toCheckInSyncRecord(stored)?.sleepEnd !== undefined }] : []
        }),
      ),
  },
  food_days: localSyncTable(foodDays, toFoodDaySyncRecord),
  weekly_answers: localSyncTable(weekly.weeklyAnswers, toWeeklyAnswersSyncRecord),
  periodic_answers: localSyncTable(weekly.periodicAnswers, toPeriodicAnswerSyncRecord),
  focus: localSyncTable(weekly.focus, toFocusSyncRecord),
  ...(tobacco ? { tobacco: localSyncTable(tobacco, toTobaccoSyncRecord) } : {}),
  ...(profile ? { profile: localSyncTable(profile, toProfileSyncRecord) } : {}),
  ...(focusDays ? { focus_days: localSyncTable(focusDays, toFocusDaySyncRecord) } : {}),
  ...(healthNumbers ? { health_numbers: localSyncTable(healthNumbers, toHealthNumberSyncRecord) } : {}),
  ...(healthNumberSettings ? { health_number_settings: localSyncTable(healthNumberSettings, toHealthNumberSettingsSyncRecord) } : {}),
  ...(scoreSnapshots ? { score_snapshots: localSyncTable(scoreSnapshots, toScoreSnapshotSyncRecord) } : {}),
  ...(setupAnswers ? { setup_answers: setupAnswersLocalTable(setupAnswers) } : {}),
  ...(healthWeights ? { health_daily: localSyncTable(healthWeights, toHealthDailySyncRecord) } : {}),
  ...(reviewDays ? { review_days: reviewDaysLocalTable(reviewDays) } : {}),
})

// The consent market, then consent decisions, before every other table: platform-sync's `firstTables` (architecture
// 13.4, "Sync order as built"). The client reorders the pull list the same way; listing it here keeps the two equal.
const firstPullTables: readonly SyncTable[] = ['user_settings', 'consents']

/** The tables to pull: exactly those with a local copy, in the order a pass pulls them. */
export const pullTablesFor = (tables: LocalSyncTables): readonly SyncTable[] =>
  [...firstPullTables, ...syncTables.filter((table) => !firstPullTables.includes(table))].filter((table) => tables[table] !== undefined)

export type SyncStoreAdapterOptions = {
  tables: LocalSyncTables
  state: SyncStateRepository
  /** The open transaction `tables` and `state` write in. Without it no record is left out: one that fails is an error. */
  transaction?: SqlDatabase
  /** Called after pulled or pushed records of a table were written, so screens can reload. */
  onWritten?: (table: SyncTable) => void
}

export const cursorKey = (table: SyncTable) => `cursor.${table}`
export const fullPullKey = (table: SyncTable) => `fullPull.${table}`
/** The ids of the records from the server this phone can never store, nothing else of them (RF-230). */
export const skippedKey = (table: SyncTable) => `skipped.${table}`

// Only the tables with a row per day, week or reading can go on without one (RF-230). Not `health_daily`: a weight left out
// could leave the low-weight protection off without anyone noticing. Never widen the server's weight range before the
// app's: `toHealthDailySyncRecord` drops a weight outside the app's range before it gets here, and nothing stops (RF-291).
// Not the consents, the settings and the answers of which the account has one: the phone would go on by an older answer, or
// send it over the account's. There a record that can't be stored stops the pass, as before.
const tablesThatSkip: ReadonlySet<SyncTable> = new Set<SyncTable>([
  'checkins',
  'food_days',
  'health_numbers',
  'score_snapshots',
  'weekly_answers',
  'focus',
  'focus_days',
])

export const readSkippedIds = async (state: Pick<SyncStateRepository, 'get'>, table: SyncTable): Promise<string[]> =>
  JSON.parse((await state.get(skippedKey(table))) ?? '[]') as string[]

// A record stored since is no longer left out.
const noteSkipped = async (state: SyncStateRepository, table: SyncTable, records: readonly SyncRecord[], skipped: readonly string[]) => {
  const before = await readSkippedIds(state, table)
  if (before.length === 0 && skipped.length === 0) return
  const answered = new Set(records.map(({ id }) => id))
  const left = [...before.filter((id) => !answered.has(id)), ...skipped]
  await state.set(skippedKey(table), left.length === 0 ? null : JSON.stringify(left))
}

/**
 * The local copies for platform-sync. Tables without a local copy read as empty and ignore writes, so they must
 * not be in the pull list (pullTablesFor).
 */
export const createSyncStoreAdapter = ({ tables, state, transaction, onWritten }: SyncStoreAdapterOptions): SyncStore => ({
  getRecords: async (table, ids) => new Map((await tables[table]?.getSyncRecords(ids)) ?? []),
  putRecords: async (table, records) => {
    const local = tables[table]
    if (!local || records.length === 0) return
    if (!transaction || !tablesThatSkip.has(table)) {
      await local.putWireRecords(records)
      onWritten?.(table)
      return
    }
    const skipped = await putStorableRecords(transaction, records, local.putWireRecords)
    await noteSkipped(state, table, records, skipped)
    if (skipped.length < records.length) onWritten?.(table)
    return skipped
  },
  markDeleted: async (table, ids) => {
    const local = tables[table]
    if (!local || ids.length === 0) return
    await local.markDeleted(ids)
    onWritten?.(table)
  },
  removeRecords: async (table, ids, options) => {
    await tables[table]?.removeRecords(ids, options)
  },
  markSent: async (table, entries) => {
    await tables[table]?.markSent?.(entries)
  },
  getCursor: (table) => state.get(cursorKey(table)),
  setCursor: async (table, cursor) => {
    // From the beginning: every record comes again.
    if (cursor === null) await state.set(skippedKey(table), null)
    await state.set(cursorKey(table), cursor)
  },
  // Only a consent decision says how far this phone had downloaded (RF-226).
  setHasMorePages: async (table, hasMore) => {
    if (table === 'consents') await state.set(consentsHaveMorePagesKey, hasMore ? '1' : null)
  },
  listIds: async (table) => [...((await tables[table]?.listIds()) ?? [])],
  getFullPull: async (table) => {
    const raw = await state.get(fullPullKey(table))
    return raw === null ? null : { seenIds: JSON.parse(raw) as string[] }
  },
  setFullPull: async (table, fullPull) => {
    // A completed full re-pull wrote every server record: carried values still waiting have nothing to land on
    // (RF-114). Cleared first, so a stop in between leaves the full pull to finish, and clear, again.
    if (fullPull === null) await state.clearCarried(table)
    await state.set(fullPullKey(table), fullPull === null ? null : JSON.stringify(fullPull.seenIds))
  },
})
