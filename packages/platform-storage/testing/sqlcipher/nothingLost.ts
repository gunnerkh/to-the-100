// What an upgrade may change in rows that were there before it, written down apart from the migrations. Everything else
// has to come out exactly as it went in.
import { isUuid } from '../../src/consts/uuid'
import { aiConsentWithoutHealth, profileIdBeforeSync, type Row } from './inventedRows'
import type { FileContent } from './phoneFile'

/**
 * A deleted row keeps only these (architecture 5.3.5); the day or week only where it is the table's natural key. Not here:
 * profile, user_settings and consents, which are not emptied. Their deleted rows stay as they were.
 */
const keptWhenDeleted: Readonly<Record<string, readonly string[]>> = {
  checkins: ['day'],
  food_days: ['day'],
  weekly_answers: ['week_start'],
  periodic_answers: [],
  focus: ['week_start'],
  focus_days: [],
  health_numbers: ['measured_at'],
  score_snapshots: ['day'],
  tobacco: [],
  health_number_settings: [],
  setup_answers: ['question'],
  review_days: ['from_day'],
  health_daily: ['day'],
}
const syncColumns = ['id', 'updated_at', 'deleted', 'device_id']
const emptyValues: readonly unknown[] = [null, 0, '[]', '{}']

const keyColumns: Readonly<Record<string, readonly string[]>> = {
  sync_outbox: ['table_name', 'record_id'],
  sync_state: ['key'],
  weekly_review_state: ['key'],
  recorded_strength_days: ['day'],
}
const keyOf = (table: string, row: Row): string => (keyColumns[table] ?? ['id']).map((column) => row[column]).join(' ')

const byKey = (table: string, rows: readonly Row[] = []): Map<string, Row> => new Map(rows.map((row) => [keyOf(table, row), row]))

const parse = (value: unknown): Record<string, unknown> => JSON.parse(String(value)) as Record<string, unknown>

const expectedRow = (table: string, before: Row, from: number, after: FileContent): Row => {
  if (before.deleted === 1 && keptWhenDeleted[table]) {
    const kept = [...syncColumns, ...keptWhenDeleted[table]]
    return Object.fromEntries(Object.entries(before).filter(([column]) => kept.includes(column)))
  }
  if (table === 'health_numbers' && from < 17) return { ...before, saved_at: before.saved_at ?? before.updated_at ?? null }
  // Nobody knows any more whether another phone logged on that day (RF-157).
  if (table === 'food_days' && from < 19) return { ...before, logged_on_other_phone: 1 }
  // Confirmed before sleep times synced: the account may not have them (RF-210 part S).
  if (table === 'checkins' && from < 21) return { ...before, sleep_sync: before.sleep_start === null && before.sleep_end === null ? 0 : 2 }
  if (table === 'sync_outbox' && from < 7) {
    const checkIn = before.table_name === 'checkins' && after.tables.checkins?.find((row) => row.id === before.record_id)
    // An update of a table that was never pulled goes up as an insert.
    const operation = before.table_name === 'weekly_answers' ? 'insert' : before.operation
    const record = checkIn ? JSON.stringify({ ...parse(before.record), doneAt: checkIn.done_at }) : before.record
    return { ...before, operation: operation ?? null, record: record ?? null }
  }
  return before
}

const differences = (table: string, key: string, expected: Row, actual: Row): string[] =>
  Object.entries(expected)
    .filter(([column, value]) => actual[column] !== value)
    .map(([column, value]) => `${table} ${key}: ${column} was ${String(value)}, is ${String(actual[column])}`)

const liveRow = (table: string, { tables }: FileContent): Row | undefined => tables[table]?.find((row) => row.deleted === 0)

const checkDeleted = (table: string, key: string, actual: Row): string[] => {
  const naturalKey = keptWhenDeleted[table]
  if (!naturalKey) return []
  const kept = [...syncColumns, ...naturalKey]
  return Object.entries(actual)
    .filter(([column, value]) => !kept.includes(column) && !emptyValues.includes(value))
    .map(([column, value]) => `${table} ${key}: deleted, but ${column} still holds ${String(value)}`)
}

const snakeCase = (name: string): string => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)

const wireValue = (value: unknown): unknown => {
  if (typeof value === 'boolean') return Number(value)
  return value !== null && typeof value === 'object' ? JSON.stringify(value) : value
}

/** Every field the server gets for a record (apps/backend README). A missing one would be lost there without a word. */
const syncFields = ['id', 'updatedAt', 'deleted', 'deviceId']
const queuedFields: Readonly<Record<string, readonly string[]>> = {
  checkins: [
    ...syncFields,
    ...['day', 'mood', 'moodTags', 'rested', 'drinks', 'drinksFromLog', 'drinksSeen', 'smokeFree', 'goodGroups', 'limitAnswer', 'limitGroups', 'extras', 'doneAt'],
  ],
  weekly_answers: [
    ...syncFields,
    ...['weekStart', 'socialDays', 'callShare', 'strengthDays', 'sittingHours', 'tvHours', 'cigarettes', 'completedAt'],
  ],
  periodic_answers: [...syncFields, 'answerType', 'answeredOn', 'value', 'itemAnswers'],
  focus: [...syncFields, 'weekStart', 'pillar', 'action', 'progressDays', 'dismissedPillars'],
  consents: [...syncFields, 'purpose', 'item', 'consentVersion', 'granted', 'decidedAt'],
  user_settings: [...syncFields, 'consentMarket'],
}

const serverPurposes: Readonly<Record<string, string>> = {
  healthProcessing: 'health_processing',
  productImprovement: 'product_improvement',
}

/** An entry the upgrade queued itself carries every field with the row's own values, and the row is a live one. */
const checkQueued = (entry: Row, from: number, after: FileContent): string[] => {
  const table = String(entry.table_name)
  const row = after.tables[table]?.find((candidate) => candidate.id === entry.record_id)
  if (!row || row.deleted !== 0) return [`sync_outbox: ${table} ${String(entry.record_id)} was queued without a live row`]
  const names: Record<string, string> =
    table === 'consents' ? { updatedAt: 'recorded_at', decidedAt: 'recorded_at', consentVersion: 'version' } : {}
  const record = parse(entry.record)
  const problems: string[] = []
  const fields = Object.keys(record).sort().join(', ')
  const needed = [...(queuedFields[table] ?? [])].sort().join(', ')
  if (fields !== needed) problems.push(`sync_outbox ${table} ${String(row.id)}: has the fields ${fields}, needs ${needed}`)
  if (table === 'consents' && (record.purpose !== serverPurposes[String(row.purpose)] || record.item !== null)) {
    problems.push(`sync_outbox consents ${String(row.id)}: ${String(row.purpose)} is queued as ${String(record.purpose)}`)
  }
  // Only a check-in the server gave us back is known there. Before version 4 there was no server.
  const operation = table === 'checkins' && from >= 4 && !String(row.updated_at).endsWith('Z') ? 'update' : 'insert'
  if (entry.operation !== operation) problems.push(`sync_outbox ${table} ${String(row.id)}: ${String(entry.operation)}, not ${operation}`)
  const skipped = table === 'consents' ? ['purpose', 'item'] : []
  const wrongValues = Object.entries(record)
    .filter(([field]) => !skipped.includes(field))
    // `drinksSeen` is in no row: nobody knows it for a number from before migration 32, and a log's then says "none".
    .filter(([field, value]) => wireValue(value) !== (field === 'drinksSeen' ? (row.drinks_from_log === 1 ? -1 : null) : row[names[field] ?? snakeCase(field)]))
    .map(([field, value]) => `sync_outbox ${table} ${String(row.id)}: ${field} is ${String(value)}, not the row's value`)
  return [...problems, ...wrongValues]
}

/** Rows that never reached a server must wait for one after the upgrade. */
const checkAllWait = (from: number, after: FileContent): string[] => {
  if (from >= 7) return []
  const queued = byKey('sync_outbox', after.tables.sync_outbox)
  const mustWait = (table: string, needed: (row: Row) => boolean) =>
    (after.tables[table] ?? [])
      .filter((row) => row.deleted === 0 && needed(row) && !queued.has(`${table} ${String(row.id)}`))
      .map((row) => `sync_outbox: ${table} ${String(row.id)} never reached a server and doesn't wait`)
  const isFromThisPhone = (row: Row) => String(row.updated_at).endsWith('Z')
  return [
    // Sync came with version 4: before it, no check-in had been sent. After it, only done times were missing.
    ...mustWait('checkins', (row) => from < 4 || row.done_at !== null),
    ...['weekly_answers', 'periodic_answers', 'focus'].flatMap((table) => mustWait(table, isFromThisPhone)),
    ...mustWait('consents', (row) => row.purpose !== 'aiLogging'),
  ]
}

/** The market of the newest health decision that still counts (architecture 13.4): "0.1-az" is `az`. */
const expectedMarket = (before: FileContent): string | undefined => {
  const decisions = (before.tables.consents ?? []).filter((row) => row.purpose === 'healthProcessing' && row.deleted === 0)
  const newest = decisions.sort((one, other) => String(one.recorded_at).localeCompare(String(other.recorded_at))).at(-1)
  const ending = String(newest?.version).split('-').at(-1)
  return newest && (ending === 'default' ? 'ww' : ending)
}

/** What an upgrade adds: exactly the settings row with the person's market, and the marks for the first pull. */
const checkAdded = (before: FileContent, after: FileContent): string[] => {
  const problems: string[] = []
  const from = before.version

  for (const [table, rows] of Object.entries(after.tables)) {
    if (before.tables[table] || ['user_settings', 'sync_outbox', 'sync_state'].includes(table)) continue
    if (rows.length > 0) problems.push(`${table}: new, but it already has ${rows.length} rows`)
  }

  if (from < 8) {
    const markets = (after.tables.user_settings ?? []).map((row) => (row.deleted === 0 ? row.consent_market : 'deleted'))
    const market = expectedMarket(before)
    if (markets.join() !== (market ?? '')) problems.push(`user_settings: the market is ${markets.join() || 'missing'}, not ${market ?? 'missing'}`)
    const settings = liveRow('user_settings', after)
    if (settings && !byKey('sync_outbox', after.tables.sync_outbox).has(`user_settings ${String(settings.id)}`)) {
      problems.push("sync_outbox: the settings row doesn't wait for the server")
    }
  }

  const known = byKey('sync_state', before.tables.sync_state)
  // The first pull decides between this phone's row and the server's (tobacco: version 12, profile: version 15).
  const marks: Record<string, unknown> = {
    'tobacco.copyPending': from < 12 && before.tables.tobacco ? liveRow('tobacco', after)?.id : undefined,
    'profile.copyPending': from < 15 ? liveRow('profile', after)?.id : undefined,
    // Version 32 downloads the check-ins once more, as a complete download. From before 21 there is no mark: that version
    // already took the position away.
    'fullPull.checkins': from >= 21 && from < 32 && known.has('cursor.checkins') ? '[]' : undefined,
  }
  const added = new Map((after.tables.sync_state ?? []).filter((row) => !known.has(String(row.key))).map((row) => [String(row.key), row.value]))
  added.delete('outbox.sequence') // checkSequence
  for (const [key, id] of Object.entries(marks)) {
    if (added.get(key) !== id) problems.push(`sync_state: ${key} is ${String(added.get(key))}, not ${String(id)}`)
    added.delete(key)
  }
  return [...problems, ...[...added.keys()].map((key) => `sync_state: ${key} is new`)]
}

const checkSequence = (after: FileContent): string[] => {
  const last = Number(after.tables.sync_state?.find((row) => row.key === 'outbox.sequence')?.value)
  const highest = Math.max(0, ...(after.tables.sync_outbox ?? []).map((row) => Number(row.sequence)))
  return last >= highest ? [] : [`sync_state: outbox.sequence is ${last}, but an entry has ${highest}`]
}

/** Everything that `after` (newest version) lost, changed or added and shouldn't have. Empty when all is well. */
export const findLosses = (before: FileContent, after: FileContent): string[] => {
  const from = before.version
  const losses: string[] = []
  for (const [table, rows] of Object.entries(before.tables)) {
    const found = byKey(table, after.tables[table])
    for (const row of rows) {
      let expected = expectedRow(table, row, from, after)
      let key = keyOf(table, row)
      if (table === 'sync_outbox' && from < 7 && row.record_id === aiConsentWithoutHealth) {
        if (found.has(key)) losses.push('sync_outbox: an AI "yes" without a health "yes" still waits (decision 44)')
        continue
      }
      if (table === 'sync_state' && row.key === 'outbox.sequence') continue // checkSequence
      // Check-ins are downloaded again once, with the account's sleep times (RF-210 part S) and the marks of logs (RF-312).
      if (table === 'sync_state' && row.key === 'cursor.checkins' && from < 32) {
        if (found.has(key)) losses.push('sync_state: the download position of the check-ins is still there')
        continue
      }
      // The setup answers are too, completely and from the start: an older app left out the three alcohol questions.
      if (table === 'sync_state' && row.key === 'fullPull.setup_answers' && from < 26) expected = { ...row, value: '[]' }
      if (table === 'sync_state' && row.key === 'cursor.setup_answers' && from < 26) {
        if (found.has(key)) losses.push('sync_state: the download position of the setup answers is still there')
        continue
      }
      if (table === 'profile' && row.id === profileIdBeforeSync) {
        key = String(liveRow('profile', after)?.id)
        if (!isUuid(key)) losses.push(`profile: the new id ${key} is not a uuid`)
        expected = { ...row, id: key }
      }
      const actual = found.get(key)
      if (!actual) {
        losses.push(`${table} ${key}: gone`)
        continue
      }
      if (table === 'sync_outbox' && actual.record !== expected.record) {
        // The same JSON may come back written differently.
        const same = JSON.stringify(parse(actual.record)) === JSON.stringify(parse(expected.record))
        if (same) expected = { ...expected, record: actual.record ?? null }
      }
      losses.push(...differences(table, key, expected, actual))
      if (row.deleted === 1) losses.push(...checkDeleted(table, key, actual))
    }
    const known = byKey(table, rows)
    const isAllowedToGrow = ['sync_outbox', 'sync_state'].includes(table)
    if (!isAllowedToGrow && found.size !== known.size) losses.push(`${table}: ${known.size} rows before, ${found.size} after`)
  }
  const knownEntries = byKey('sync_outbox', before.tables.sync_outbox)
  const queued = (after.tables.sync_outbox ?? []).filter((entry) => !knownEntries.has(keyOf('sync_outbox', entry)))
  return [
    ...losses,
    ...checkAdded(before, after),
    ...queued.flatMap((entry) => checkQueued(entry, from, after)),
    ...checkAllWait(from, after),
    ...checkSequence(after),
  ]
}

/**
 * The content without what an upgrade makes up as it runs (the profile's new id, the settings row's id and time), so two
 * upgrades of the same file can be compared.
 */
export const withoutMadeUpValues = (before: FileContent, after: FileContent): unknown => {
  const settings = before.tables.user_settings?.length ? undefined : after.tables.user_settings?.[0]
  const profile = liveRow('profile', before)?.id === profileIdBeforeSync ? liveRow('profile', after) : undefined
  const madeUp = [settings?.id, settings?.updated_at, profile?.id].filter((value) => value !== undefined)
  const text = madeUp.reduce<string>((json, value, index) => json.replaceAll(String(value), `made-up-${index}`), JSON.stringify(after.tables))
  return JSON.parse(text)
}
