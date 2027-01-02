import { StorageError } from './StorageError'
import { clearFirstScoreMark } from './firstScoreMark'
import { enqueueSyncChange, moveToEndOfQueue } from './syncOutboxRepository'
import { deviceIdIn } from './syncStateRepository'
import type { ConsentLanguage, ConsentRecord, ConsentSyncRecord, SqlDatabase, StoredConsent } from './types'
import { setConsentMarketIn, type ConsentMarketSetting } from './userSettingsRepository'

// Consent decisions on the phone (compliance 3.3): one row per decision, never deleted, so the history is kept. Only
// its place in the order is ever changed, by the server (putSyncRecords): its time, earlier or later, and the mark "order
// unknown". Unsent decisions move along. The latest decision for
// a purpose is the one in force (latest recorded_at, then the row written last), except that a marked "yes" never counts
// (RF-226). A new decision is always recorded later
// than the ones before it, so a phone clock that was ahead at a "yes" can't hide the "no" after it (RF-225).
// Every decision made on this phone is queued for the server's append-only `consents` in the same transaction; decisions
// made on another phone arrive through sync and are added as history (putSyncRecords).
//
// Founder decision 44 and Dr. Fatima's consent ruling (30 Nov 2026), enforced here for every caller:
// - An AI-logging grant needs the health-data consent first: recordConsent refuses it otherwise
//   (StorageError 'healthConsentRequired'), so it is never saved or synced.
// - Withdrawing the health-data consent withdraws AI logging too: withdrawHealthConsent records both rows in one
//   transaction. recordConsent refuses a health-data "no" while AI logging is on ('aiWithdrawalRequired').
// - Turning health back on does not restore AI logging: nothing here writes an AI grant except the user's own
//   recordConsent call.
// - Withdrawing the product-improvement consent deletes every product event still queued on the phone, in the same
//   transaction (Dr. Fatima, RF-22 review), so nothing queued before a "no" is sent after a later "yes". A "no" pulled
//   from another phone does the same. The "first score seen" mark goes with them (RF-100, firstScoreMark.ts).

/** The app's purpose names (camelCase). The server uses the same names in snake_case. */
export const healthConsentPurpose = 'healthProcessing'
export const aiLoggingConsentPurpose = 'aiLogging'
export const productImprovementConsentPurpose = 'productImprovement'

// The outbox table product events are queued for (the server's `events`).
const productEventsSyncTable = 'events'

// The server table consent decisions sync with (platform-sync syncTables). Append-only there too.
export const consentSyncTable = 'consents'

// "aiLogging" -> "ai_logging": the app names purposes in camelCase, the server's CHECK list in snake_case.
const toServerPurpose = (purpose: string) => purpose.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
const fromServerPurpose = (purpose: string) => purpose.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase())

// A stored decision in the server's wire shape (camelCase; platform-sync maps it to snake_case).
// Without `orderUnknownWith`, which only the server sets.
export const toConsentSyncRecord = (consent: ConsentRecord & Partial<StoredConsent>): ConsentSyncRecord => ({
  id: consent.id,
  updatedAt: consent.recordedAt,
  deleted: false,
  deviceId: consent.deviceId ?? null,
  purpose: toServerPurpose(consent.purpose),
  item: null,
  consentVersion: consent.version,
  granted: consent.granted,
  decidedAt: consent.recordedAt,
  language: consent.language ?? null,
  phoneDecidedAt: consent.phoneDecidedAt ?? null,
  madeAfter: consent.madeAfter ?? null,
})

type ConsentRow = {
  id: string
  purpose: string
  version: string
  granted: 0 | 1
  recorded_at: string
  updated_at: string
  device_id: string | null
  language: ConsentLanguage | null
  phone_decided_at: string | null
  made_after: string | null
  order_unknown_with: string | null
}

const consentColumns =
  'id, purpose, version, granted, recorded_at, updated_at, device_id, language, phone_decided_at, made_after, order_unknown_with'

const toConsentRecord = (row: ConsentRow): StoredConsent => ({
  id: row.id,
  purpose: row.purpose,
  version: row.version,
  granted: row.granted === 1,
  recordedAt: row.recorded_at,
  deviceId: row.device_id,
  language: row.language,
  phoneDecidedAt: row.phone_decided_at,
  madeAfter: row.made_after,
  orderUnknownWith: row.order_unknown_with,
})

const rowToSyncRecord = (row: ConsentRow): ConsentSyncRecord => ({
  ...toConsentSyncRecord(toConsentRecord(row)),
  updatedAt: row.updated_at,
})

const placeholders = (count: number) => Array.from({ length: count }, () => '?').join(', ')

/**
 * One phone never gives two decisions the same time (`decisionTimeIn`), so equal times come from two phones and nobody
 * knows which was first: the "no" counts. The server does the same (`private.limit_decided_at`).
 */
export const latestDecisionFirst = 'recorded_at DESC, granted ASC, rowid DESC'

/**
 * SQL: 1 for a "yes" that may count. One the server marked "order unknown" never does, also before the "no" it lost to is
 * downloaded (RF-226).
 */
export const countsAsGrant = '(granted = 1 AND order_unknown_with IS NULL)'

const latestRowIn = (db: SqlDatabase, purpose: string, at?: string): Promise<ConsentRow | null> =>
  at === undefined
    ? db.getFirst<ConsentRow>(
        `SELECT ${consentColumns} FROM consents WHERE purpose = ? AND deleted = 0 ORDER BY ${latestDecisionFirst} LIMIT 1`,
        [purpose],
      )
    : db.getFirst<ConsentRow>(
        `SELECT ${consentColumns} FROM consents WHERE purpose = ? AND deleted = 0 AND recorded_at <= ?
         ORDER BY ${latestDecisionFirst} LIMIT 1`,
        [purpose, at],
      )

/**
 * The latest decision for a purpose, or the latest one recorded at or before `at` (ISO 8601) when given. A "yes" marked
 * "order unknown" is reported as not granted.
 */
export const latestConsentIn = async (db: SqlDatabase, purpose: string, at?: string): Promise<ConsentRecord | null> => {
  const row = await latestRowIn(db, purpose, at)
  if (!row) return null
  const consent = toConsentRecord(row)
  return { ...consent, granted: consent.granted && consent.orderUnknownWith === null }
}

const isGranted = (consent: ConsentRecord | null) => consent?.granted === true

/** One answer to the health agreement: when (ISO 8601), and whether health information was on from then. */
export type HealthDecision = { decidedAt: string; isOn: boolean }

/**
 * Every answer to the health agreement this phone knows, its own and those from other phones, oldest first. At the same time
 * the "no" comes last, so it counts (`latestDecisionFirst`). A pause without a "no" (another country, a new text) isn't here.
 */
export const readHealthDecisions = async (db: SqlDatabase): Promise<HealthDecision[]> => {
  const rows = await db.getAll<{ recorded_at: string; is_on: number }>(
    `SELECT recorded_at, ${countsAsGrant} AS is_on FROM consents WHERE purpose = ? AND deleted = 0 ORDER BY recorded_at, granted DESC, rowid`,
    [healthConsentPurpose],
  )
  return rows.map(({ recorded_at: decidedAt, is_on: isOn }) => ({ decidedAt, isOn: isOn === 1 }))
}

const insertConsent = (db: SqlDatabase, consent: StoredConsent, updatedAt: string = consent.recordedAt) =>
  db.run(
    `INSERT INTO consents (${consentColumns}) VALUES (${placeholders(11)})`,
    [
      consent.id,
      consent.purpose,
      consent.version,
      consent.granted ? 1 : 0,
      consent.recordedAt,
      updatedAt,
      consent.deviceId ?? null,
      consent.language ?? null,
      consent.phoneDecidedAt,
      consent.madeAfter,
      consent.orderUnknownWith,
    ],
  )

// Every queued product event, parked ones included, and the "first score seen" mark that would become one (RF-100).
const dropQueuedProductEvents = async (db: SqlDatabase) => {
  await db.run('DELETE FROM sync_outbox WHERE table_name = ?', [productEventsSyncTable])
  await clearFirstScoreMark(db)
}

// Health and AI logging are compared with each other (aiLoggingConsentIn), so they share one order.
const purposesOrderedWith = (purpose: string): readonly string[] =>
  purpose === healthConsentPurpose || purpose === aiLoggingConsentPurpose ? [healthConsentPurpose, aiLoggingConsentPurpose] : [purpose]

/** `now`, or just after the latest decision it must follow when that one has the same or a later time. */
const decisionTimeIn = async (db: SqlDatabase, purpose: string, now: string): Promise<string> => {
  const purposes = purposesOrderedWith(purpose)
  const row = await db.getFirst<{ latest: string | null }>(
    `SELECT MAX(recorded_at) AS latest FROM consents WHERE deleted = 0 AND purpose IN (${placeholders(purposes.length)})`,
    [...purposes],
  )
  const latest = row?.latest ?? null
  return latest === null || latest < now ? now : new Date(Date.parse(latest) + 1).toISOString()
}

/**
 * This phone's clock, or just after its latest earlier answer when that one has the same or a later time: the clock was set
 * back. The server orders the answers of one phone by this time only (RF-226). An older time that is missing or can't be
 * read is skipped.
 */
const phoneTimeIn = async (db: SqlDatabase, purpose: string, now: string, deviceId: string): Promise<string> => {
  const purposes = purposesOrderedWith(purpose)
  const rows = await db.getAll<{ time: string }>(
    `SELECT phone_decided_at AS time FROM consents
     WHERE device_id = ? AND phone_decided_at IS NOT NULL AND purpose IN (${placeholders(purposes.length)})`,
    [deviceId, ...purposes],
  )
  const latest = rows.map(({ time }) => Date.parse(time)).reduce((max, time) => (time > max ? time : max), -Infinity)
  return latest >= Date.parse(now) ? new Date(latest + 1).toISOString() : now
}

// A "no" to any of these ends a "yes" to `purpose`.
const purposesThatEnd = (purpose: string): readonly string[] =>
  purpose === aiLoggingConsentPurpose ? [aiLoggingConsentPurpose, healthConsentPurpose] : [purpose]

const queuedGrantsOf = "DELETE FROM sync_outbox WHERE table_name = ? AND json_extract(record, '$.purpose') = ? AND json_extract(record, '$.granted') = 1"

// An AI grant the server refused waits to be sent again. Sent after a "no", it could be stored as the later one and count
// (RF-225), so a "no" takes it off the queue. It stays in the history here, and the server never acted on it.
const dropQueuedAiGrants = (db: SqlDatabase) => db.run(queuedGrantsOf, [consentSyncTable, toServerPurpose(aiLoggingConsentPurpose)])

// The same for every purpose, but only a grant that was refused: one that was not goes up before the "no", as given. If one
// still arrives after the "no", the server puts it before it, by `phone_decided_at` (RF-226).
const dropRefusedGrants = (db: SqlDatabase, purpose: string) =>
  db.run(`${queuedGrantsOf} AND (rejections > 0 OR parked = 1)`, [consentSyncTable, toServerPurpose(purpose)])

const recordAndQueue = async (db: SqlDatabase, consent: StoredConsent) => {
  if (!consent.granted) await dropRefusedGrants(db, consent.purpose)
  // A "no" to health ends AI reading too, also a grant that didn't count any more and so gets no "no" of its own.
  if (!consent.granted && purposesThatEnd(aiLoggingConsentPurpose).includes(consent.purpose)) await dropQueuedAiGrants(db)
  await insertConsent(db, consent)
  await enqueueSyncChange(db, consentSyncTable, toConsentSyncRecord(consent), 'insert')
}

/** The download position of the decisions (the app's sync store): "<time>,<id>". */
const downloadPositionKey = `cursor.${consentSyncTable}`

/**
 * `sync_state` key: the position up to which the account's decisions were read after sign-in, before the first download
 * (architecture 5.3.13, section 4). Only `made_after` uses it. Not about the person.
 */
const consentsReadUpToKey = 'consents.readUpTo'

/** Only for the account this database belongs to; a database never changes its account (accountBinding.ts). */
export const storeConsentsReadUpTo = (db: SqlDatabase, position: string): Promise<void> =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [consentsReadUpToKey, position])

/**
 * `sync_state` key: set while a download of the decisions stopped between two pages (offline, the app closed). Decisions of one
 * server transaction share their time and a page can end between them, so the last time is then not known to be complete.
 */
export const consentsHaveMorePagesKey = 'consents.hasMorePages'

// The time part as the server wrote it, all six decimals: cut to milliseconds, a "yes" would seem to miss the last "no".
// Between two pages a moment earlier (whole milliseconds, which is enough): claiming too little can only lead to "no".
const receivedUpToIn = async (db: SqlDatabase): Promise<string | null> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key IN (?, ?) ORDER BY key = ? DESC LIMIT 1', [
    downloadPositionKey,
    consentsReadUpToKey,
    downloadPositionKey,
  ])
  const time = row?.value.split(',')[0] || null
  if (time === null || !(await db.getFirst('SELECT 1 FROM sync_state WHERE key = ?', [consentsHaveMorePagesKey]))) return time
  const parsed = Date.parse(time)
  return Number.isNaN(parsed) ? null : new Date(parsed - 1).toISOString()
}

/**
 * What a decision made now carries (RF-226): its place in the order, this phone's time (`phoneTimeIn`), this phone's id and how
 * far it had downloaded. Read in the transaction that stores the decision, so it is fixed at the answer.
 */
const answeredHere = async (db: SqlDatabase, purpose: string, input: Pick<ConsentRecord, 'recordedAt' | 'deviceId'>) => {
  const deviceId = input.deviceId ?? (await deviceIdIn(db))
  return {
    recordedAt: await decisionTimeIn(db, purpose, input.recordedAt),
    phoneDecidedAt: await phoneTimeIn(db, purpose, input.recordedAt, deviceId),
    madeAfter: await receivedUpToIn(db),
    deviceId,
    orderUnknownWith: null,
  }
}

export type WithdrawHealthConsentInput = {
  // Version of the health-data text the user is answering (the same one onboarding records).
  version: string
  // The language of the screen (C4).
  language?: ConsentLanguage | null
  recordedAt: string
  deviceId?: string | null
  // IDs for the new rows (two when AI logging was on).
  newId: () => string
}

/**
 * Whether the health-data consent is on now, asked inside the transaction that depends on it. The app gives the version
 * rules (architecture 13.4: market and floor); without them the latest decision being a grant is enough.
 */
export type IsHealthConsentOn = (db: SqlDatabase) => Promise<boolean>

export const latestHealthDecisionIsGrant: IsHealthConsentOn = async (db) => isGranted(await latestConsentIn(db, healthConsentPurpose))

/**
 * Appends a decision and queues it, in one transaction. Throws StorageError (nothing stored) for an AI-logging
 * grant without a granted health-data consent, and for a health-data "no" while AI logging is on.
 */
export const recordConsentIn = (
  db: SqlDatabase,
  consent: ConsentRecord,
  isHealthConsentOn: IsHealthConsentOn = latestHealthDecisionIsGrant,
): Promise<void> =>
  db.transaction(async (transaction) => {
    if (consent.purpose === aiLoggingConsentPurpose && consent.granted) {
      if (!(await isHealthConsentOn(transaction))) {
        throw new StorageError('healthConsentRequired', 'An AI-logging grant needs the health-data consent first (decision 44)')
      }
    }
    if (consent.purpose === healthConsentPurpose && !consent.granted) {
      if (isGranted(await latestConsentIn(transaction, aiLoggingConsentPurpose))) {
        throw new StorageError('aiWithdrawalRequired', 'Withdrawing the health-data consent must withdraw AI logging too')
      }
    }
    await recordAndQueue(transaction, { ...consent, ...(await answeredHere(transaction, consent.purpose, consent)) })
    if (consent.purpose === productImprovementConsentPurpose && !consent.granted) await dropQueuedProductEvents(transaction)
  })

/**
 * Turning the health-data consent off (Dr. Fatima's ruling, section 3): records health-data "no" and, when AI
 * logging is on, AI-logging "no" with the version of its latest grant, at the same time, in one transaction. Both
 * rows are queued, health first. Returns whether AI logging was turned off too.
 */
export const withdrawHealthConsentIn = async (db: SqlDatabase, input: WithdrawHealthConsentInput): Promise<{ aiWithdrawn: boolean }> => {
  let aiWithdrawn = false
  await db.transaction(async (transaction) => {
    aiWithdrawn = await appendHealthWithdrawal(transaction, input)
  })
  return { aiWithdrawn }
}

const appendHealthWithdrawal = async (transaction: SqlDatabase, input: WithdrawHealthConsentInput): Promise<boolean> => {
  const ai = await latestConsentIn(transaction, aiLoggingConsentPurpose)
  const answered = await answeredHere(transaction, healthConsentPurpose, input)
  await recordAndQueue(transaction, {
    id: input.newId(),
    purpose: healthConsentPurpose,
    version: input.version,
    granted: false,
    ...answered,
    language: input.language ?? null,
  })
  if (ai?.granted) {
    await recordAndQueue(transaction, {
      id: input.newId(),
      purpose: aiLoggingConsentPurpose,
      version: ai.version,
      granted: false,
      ...answered,
      language: ai.language ?? null,
    })
  }
  return ai?.granted === true
}

export type HealthDecisionInput = WithdrawHealthConsentInput & {
  granted: boolean
  language: ConsentLanguage
  // The market whose text was shown. Saved with the answer, so the two can never disagree (Dr. Fatima, 22 Dec 2026).
  market: ConsentMarketSetting
  // The same answer to the same text again stores nothing, unless it is a "yes" that no longer counts.
  skipsRepeat?: boolean
}

/**
 * The answer to the health-data text of a market: the market and the decision in one transaction, both queued. A "no"
 * takes AI logging with it, as `withdrawHealthConsentIn`. A "yes" never turns AI logging on.
 */
export const recordHealthDecisionIn = async (
  db: SqlDatabase,
  input: HealthDecisionInput,
  isHealthConsentOn: IsHealthConsentOn = latestHealthDecisionIsGrant,
): Promise<{ aiWithdrawn: boolean }> => {
  let aiWithdrawn = false
  await db.transaction(async (transaction) => {
    // The answer as given: a "no" after a "yes" that doesn't count any more is a new answer.
    const latest = await latestRowIn(transaction, healthConsentPurpose)
    const isRepeat = latest !== null && (latest.granted === 1) === input.granted && latest.version === input.version
    if (input.skipsRepeat && isRepeat && (!input.granted || (await isHealthConsentOn(transaction)))) return
    await setConsentMarketIn(transaction, input.market, { updatedAt: input.recordedAt, newId: input.newId, deviceId: input.deviceId ?? undefined })
    if (!input.granted) {
      aiWithdrawn = await appendHealthWithdrawal(transaction, input)
      return
    }
    await recordAndQueue(transaction, {
      id: input.newId(),
      purpose: healthConsentPurpose,
      version: input.version,
      granted: true,
      ...(await answeredHere(transaction, healthConsentPurpose, input)),
      language: input.language,
    })
  })
  return { aiWithdrawn }
}

/**
 * Whether AI logging may run (decision 44): the latest AI-logging decision is a grant, the health-data consent is
 * granted now, and it was granted when that AI grant was made (an AI grant saved before decision 44 without a
 * health-data consent never counts), with no health "no" since. That "no" may come from another phone that didn't know
 * the AI grant yet, so without an AI "no"; a later health "yes" doesn't bring AI logging back (RF-152). The version check
 * (major) stays with the caller. A health "no" that came to this phone after the AI grant ends it whatever its time says: that
 * grant was given without knowing of it (RF-226). A health "yes" that stopped counting and is given again brings AI logging back with it:
 * that "yes" was never withdrawn (C7).
 */
export const aiLoggingConsentIn = async (
  db: SqlDatabase,
  isHealthConsentOn: IsHealthConsentOn = latestHealthDecisionIsGrant,
): Promise<ConsentRecord | null> => {
  const ai = await latestConsentIn(db, aiLoggingConsentPurpose)
  if (!ai?.granted) return ai
  const healthThen = await latestConsentIn(db, healthConsentPurpose, ai.recordedAt)
  const withdrawnSince = await db.getFirst(
    `SELECT 1 AS withdrawn FROM consents WHERE purpose = ? AND granted = 0 AND deleted = 0
       AND (recorded_at > ? OR rowid > (SELECT rowid FROM consents WHERE id = ?)) LIMIT 1`,
    [healthConsentPurpose, ai.recordedAt, ai.id],
  )
  return withdrawnSince === null && isGranted(healthThen) && (await isHealthConsentOn(db)) ? ai : { ...ai, granted: false }
}

/**
 * After the server was restored from a backup (architecture 5.3.12, section 5), in the caller's transaction: every "no" is
 * queued, whatever its date, and a "yes" only if it is in force with no "no" after it, by its time or in the order of
 * writing (a clock can have been ahead). A "yes" that was ended could count again. What waits stays, parked ones parked. All
 * go in the order they were written, so the server's correction of future times keeps that order. Sent twice, a decision is
 * stored once.
 */
export const queueConsentsAgain = async (db: SqlDatabase): Promise<void> => {
  const rows = await db.getAll<ConsentRow & { written: number }>(
    `SELECT ${consentColumns}, rowid AS written FROM consents WHERE deleted = 0 ORDER BY rowid`,
  )
  const waiting = new Set(
    (await db.getAll<{ id: string }>('SELECT record_id AS id FROM sync_outbox WHERE table_name = ?', [consentSyncTable])).map(({ id }) => id),
  )
  const isInForce = async (row: ConsentRow & { written: number }): Promise<boolean> => {
    const latest = row.purpose === aiLoggingConsentPurpose ? await aiLoggingConsentIn(db) : await latestConsentIn(db, row.purpose)
    if (latest?.id !== row.id || !latest.granted) return false
    const ending = rows.filter(({ purpose, granted }) => granted === 0 && purposesThatEnd(row.purpose).includes(purpose))
    return !ending.some((no) => no.recorded_at >= row.recorded_at || no.written > row.written)
  }
  for (const row of rows) {
    if (waiting.has(row.id)) await moveToEndOfQueue(db, { table: consentSyncTable, id: row.id })
    else if (row.granted === 0 || (await isInForce(row))) await enqueueSyncChange(db, consentSyncTable, rowToSyncRecord(row), 'insert')
  }
}

export type ConsentSyncRepository = {
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, ConsentSyncRecord>>
  /**
   * Adds decisions pulled from the server (or the server's copy of a pushed one) as history. A row already on the
   * phone keeps its answer (append-only) and takes its place in the order from the server, earlier (RF-225: a time in the
   * future) or later, and the mark "order unknown" (RF-226). With its own place, this phone could go on using health
   * information after a "no" on another one. Unsent answers given after it stay after it.
   * Rows with an item (buddy sharing, not recorded on the phone yet) and tombstones are not stored. Decision 44: an AI-logging grant is stored only if the health-data consent was
   * granted when it was made (rows are added oldest first, health-data rows before others of the same time).
   */
  putSyncRecords: (records: readonly ConsentSyncRecord[]) => Promise<void>
  /** No-op: a consent decision is never deleted on the phone (the server never deletes one either). */
  markDeleted: (ids: readonly string[]) => Promise<void>
  /** No-op: consents have no natural key, so the server never rekeys one. */
  removeRecords: (ids: readonly string[]) => Promise<void>
  listIds: () => Promise<string[]>
}

// Local times are compared as text, so a pulled time ("2026-11-30T09:00:00.123456+00:00") is stored in the phone's
// own form ("2026-11-30T09:00:00.123Z"). Null when it is not a time.
const toLocalInstant = (value: string): string | null => {
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

const purposeOrder = (record: ConsentSyncRecord) => (fromServerPurpose(record.purpose) === healthConsentPurpose ? 0 : 1)

type PulledConsent = ConsentSyncRecord & { recordedAt: string }

// A "yes" taken off the queue (dropQueuedAiGrants) never gets a time from the server. When a later decision's time is
// put right, it moves along, or it would look like the newer one. Only the server's copy gives a row an `updated_at`
// of its own, so an equal one may never have reached the server. If it did, its time is already earlier, or the next
// pull corrects it.
const moveUnsentDecisionsBefore = (db: SqlDatabase, purpose: string, from: string, to: string) => {
  const purposes = purposesOrderedWith(purpose)
  return db.run(
    `UPDATE consents SET recorded_at = ?, updated_at = ?
     WHERE purpose IN (${placeholders(purposes.length)}) AND recorded_at > ? AND recorded_at < ? AND updated_at = recorded_at
       AND id NOT IN (SELECT record_id FROM sync_outbox WHERE table_name = ?)`,
    [to, to, ...purposes, to, from, consentSyncTable],
  )
}

// An answer the server has not placed yet was given after the one that moves, so it stays after it, and after the unsent ones
// before it. What waits to be sent doesn't change: the server puts it in place itself.
const keepUnsentDecisionsAfter = async (db: SqlDatabase, purpose: string, id: string, movedTo: string) => {
  const purposes = purposesOrderedWith(purpose)
  const later = await db.getAll<{ id: string; recorded_at: string }>(
    `SELECT id, recorded_at FROM consents
     WHERE purpose IN (${placeholders(purposes.length)}) AND updated_at = recorded_at
       AND rowid > (SELECT rowid FROM consents WHERE id = ?)
     ORDER BY recorded_at, rowid`,
    [...purposes, id],
  )
  let previous = movedTo
  for (const decision of later) {
    if (decision.recorded_at > previous) return
    const time = new Date(Date.parse(previous) + 1).toISOString()
    previous = time
    await db.run('UPDATE consents SET recorded_at = ?, updated_at = ? WHERE id = ?', [time, time, decision.id])
  }
}

const compareText = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1)

// Within one millisecond the server's own text decides (it has microseconds, always in UTC).
const byDecisionTime = (a: PulledConsent, b: PulledConsent) =>
  compareText(a.recordedAt, b.recordedAt) || compareText(a.decidedAt, b.decidedAt) || purposeOrder(a) - purposeOrder(b)

export const createConsentSyncRepository = (db: SqlDatabase): ConsentSyncRepository => ({
  getSyncRecords: async (ids) => {
    if (ids.length === 0) return new Map()
    const rows = await db.getAll<ConsentRow>(`SELECT ${consentColumns} FROM consents WHERE id IN (${placeholders(ids.length)})`, [...ids])
    return new Map(rows.map((row) => [row.id, rowToSyncRecord(row)]))
  },

  putSyncRecords: (records) =>
    db.transaction(async (transaction) => {
      const storable = records.flatMap((record): PulledConsent[] => {
        const recordedAt = toLocalInstant(record.decidedAt)
        return !record.deleted && record.item === null && recordedAt !== null ? [{ ...record, recordedAt }] : []
      })
      let productDecisionsChanged = false
      for (const record of storable.sort(byDecisionTime)) {
        const purpose = fromServerPurpose(record.purpose)
        const known = await transaction.getFirst<{ recorded_at: string }>('SELECT recorded_at FROM consents WHERE id = ?', [record.id])
        if (known) {
          await transaction.run(
            'UPDATE consents SET recorded_at = ?, updated_at = ?, order_unknown_with = coalesce(?, order_unknown_with) WHERE id = ?',
            [record.recordedAt, record.updatedAt, record.orderUnknownWith ?? null, record.id],
          )
          if (record.recordedAt < known.recorded_at) await moveUnsentDecisionsBefore(transaction, purpose, known.recorded_at, record.recordedAt)
          if (record.recordedAt > known.recorded_at) await keepUnsentDecisionsAfter(transaction, purpose, record.id, record.recordedAt)
          if (purpose === productImprovementConsentPurpose) productDecisionsChanged = true
          continue
        }
        if (purpose === aiLoggingConsentPurpose && record.granted) {
          if (!isGranted(await latestConsentIn(transaction, healthConsentPurpose, record.recordedAt))) continue
        }
        await insertConsent(
          transaction,
          {
            id: record.id,
            purpose,
            version: record.consentVersion,
            granted: record.granted,
            recordedAt: record.recordedAt,
            deviceId: record.deviceId,
            language: record.language,
            phoneDecidedAt: record.phoneDecidedAt,
            madeAfter: record.madeAfter,
            orderUnknownWith: record.orderUnknownWith ?? null,
          },
          record.updatedAt,
        )
        // A "no" to health from another phone: an AI grant still waiting here was given without knowing of it.
        if (purpose === healthConsentPurpose && !record.granted) await dropQueuedAiGrants(transaction)
        if (purpose === productImprovementConsentPurpose) productDecisionsChanged = true
      }
      // A "no" from another phone that is now the decision in force: this phone's queued events are not sent either.
      if (productDecisionsChanged && !isGranted(await latestConsentIn(transaction, productImprovementConsentPurpose))) {
        await dropQueuedProductEvents(transaction)
      }
    }),

  markDeleted: async () => undefined,
  removeRecords: async () => undefined,

  listIds: async () => (await db.getAll<{ id: string }>('SELECT id FROM consents')).map((row) => row.id),
})
