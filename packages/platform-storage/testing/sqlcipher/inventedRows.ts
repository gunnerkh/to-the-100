// Invented data for a phone file at any schema version: what a person who used the app for `days` days could have.
// Every value is made up. A table or column is filled as soon as the version has it, so a new migration only needs its
// new column here (encryptedUpgrade.test.ts fails while one is missing).
import type { SqlDatabase, SqlValue } from '../../src/types'

export type Row = Record<string, SqlValue>

/** Readable text that must never be readable in the file. */
export const inventedText = 'Aynur Uydurma, çay içir və gəzir 田中さん 🙂 it\'s "fine"'

const firstDay = Date.UTC(2025, 10, 3)
const dayAt = (index: number): string => new Date(firstDay + index * 86_400_000).toISOString().slice(0, 10)

/** A fixed uuid per kind and number, so a row can be found again after the upgrade. */
export const idFor = (kind: number, index: number): string =>
  `${kind.toString(16).padStart(8, '0')}-0000-4000-8000-${index.toString(16).padStart(12, '0')}`

const deviceId = 'ios-invented-1'
const onThisPhone = (day: string): string => `${day}T19:04:10.123Z`
const fromServer = (day: string): string => `${day}T19:04:12.123456+00:00`

/** Consent ids the tests look for: an AI "yes" given before any health "yes" is never sent (decision 44, migration 7). */
export const aiConsentWithoutHealth = idFor(2, 0)

export const profileIdBeforeSync = 'local-profile'

const checkIns = (days: number): Row[] =>
  Array.from({ length: days }, (_, index): Row[] => {
    const day = dayAt(index)
    const isAnswered = index % 5 !== 4
    const isNightCleared = index % 12 === 9
    const row: Row = {
      id: idFor(3, index),
      day,
      mood: isAnswered ? 1 + (index % 5) : null,
      mood_tags: index % 3 === 0 ? '["work","sleep"]' : index % 3 === 1 ? '[]' : null,
      rested: 1 + (index % 5),
      drinks: index % 4 === 0 ? 0 : index % 4,
      smoke_free: index % 3 === 0 ? 1 : index % 3 === 1 ? 0 : null,
      good_groups: isAnswered ? '["vegetables","fishSeafood"]' : '[]',
      limit_answer: index % 2,
      limit_groups: index % 2 === 1 ? '["sweetsPastries"]' : null,
      extras: index % 6 === 0 ? '["sauna","hobby"]' : null,
      sleep_start: isNightCleared ? null : `${day}T23:10:00.000Z`,
      sleep_end: isNightCleared ? null : `${day}T06:45:00.000Z`,
      sleep_sync: index % 3,
      sleep_cleared: isNightCleared ? 1 : null,
      drinks_from_log: index % 4 === 1 ? 1 : null,
      done_at: isAnswered ? onThisPhone(day) : null,
      updated_at: index % 2 === 0 ? onThisPhone(day) : fromServer(day),
      deleted: 0,
      device_id: index % 7 === 0 ? null : deviceId,
    }
    // Every tenth day was deleted once and entered again.
    return index % 10 === 0 ? [{ ...row, id: idFor(103, index), deleted: 1 }, row] : [row]
  }).flat()

const foodDays = (days: number): Row[] =>
  Array.from({ length: Math.ceil(days / 2) }, (_, index) => ({
    id: idFor(5, index),
    day: dayAt(index),
    good_groups: '["vegetables","nutsSeeds"]',
    limit_groups: index % 2 === 0 ? '[]' : '["sugaryDrinks"]',
    source: ['tap', 'photo', 'voice'][index % 3] ?? 'tap',
    alcohol_grams: index % 4 === 0 ? 12.75 : 0,
    log_count: 1 + (index % 3),
    logged_on_other_phone: index % 3 === 0 ? 1 : 0,
    updated_at: onThisPhone(dayAt(index)),
    deleted: index % 9 === 8 ? 1 : 0,
    device_id: deviceId,
  }))

const weekly = (days: number): { weeklyAnswers: Row[]; periodicAnswers: Row[]; focus: Row[]; focusDays: Row[] } => {
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, index) => ({ index, start: dayAt(index * 7) }))
  const common = (index: number, day: string): Row => ({
    updated_at: index % 2 === 0 ? onThisPhone(day) : fromServer(day),
    deleted: index % 6 === 5 ? 1 : 0,
    device_id: deviceId,
  })
  return {
    weeklyAnswers: weeks.map(({ index, start }) => ({
      id: idFor(6, index),
      week_start: start,
      social_days: index % 8,
      call_share: 0.5,
      strength_days: 2,
      sitting_hours: 7.5,
      tv_hours: 0,
      cigarettes: index % 2 === 0 ? 0 : null,
      completed_at: index % 3 === 0 ? null : onThisPhone(start),
      ...common(index, start),
    })),
    periodicAnswers: weeks.map(({ index, start }) => ({
      id: idFor(7, index),
      ...([
        { answer_type: 'who5', value: 17, item_answers: '[3,4,3,4,3]' },
        { answer_type: 'weight', value: 81.4, item_answers: null },
        { answer_type: 'waist', value: 96.5, item_answers: null },
      ][index % 3] as Row),
      answered_on: start,
      date_was_wrong: index % 3 === 1 ? 1 : 0,
      ...common(index, start),
    })),
    focus: weeks.map(({ index, start }) => ({
      id: idFor(8, index),
      week_start: start,
      pillar: 'activity',
      action: 'activity.walkAfterDinner',
      progress_days: index % 8,
      dismissed_pillars: '["mood","alcohol"]',
      counts_from: dayAt(index * 7 + 2),
      ...common(index, start),
    })),
    focusDays: weeks.map(({ index, start }) => ({
      id: idFor(13, index),
      week_start: start,
      day: dayAt(index * 7 + 3),
      action: 'activity.walkAfterDinner',
      source: index % 2 === 0 ? 'tap' : 'automatic',
      marked_on: dayAt(index * 7 + 3),
      ...common(index, start),
    })),
  }
}

const consent = (index: number, day: string, purpose: string, version: string, granted: number, language: string | null): Row => ({
  id: idFor(2, index),
  purpose,
  version,
  granted,
  recorded_at: onThisPhone(day),
  updated_at: onThisPhone(day),
  deleted: 0,
  device_id: index % 2 === 0 ? deviceId : null,
  language,
  phone_decided_at: onThisPhone(day),
  made_after: fromServer(day).replace('+00:00', 'Z'),
  order_unknown_with: index === 3 ? idFor(2, 2) : null,
})

const waiting = (sequence: number, table: string, id: string, operation: string, record: Row, parked = 0): Row => ({
  table_name: table,
  record_id: id,
  operation,
  record: JSON.stringify({ id, deviceId, ...record }),
  sequence,
  rejections: parked * 5,
  parked,
})

/** A row that was deleted once. A rebuild of its table must not bring it back. */
const deletedRow = (row: Row): Row => ({ ...row, updated_at: onThisPhone(dayAt(1)), deleted: 1, device_id: deviceId })

/** Every table's rows at the newest version. `outbox` entries wait for the server, one of them parked. */
const allRows = (version: number, days: number): Record<string, Row[]> => {
  const { weeklyAnswers, periodicAnswers, focus, focusDays } = weekly(days)
  const now = onThisPhone(dayAt(days))
  const outbox = [
    waiting(3, 'checkins', idFor(3, 0), 'update', { updatedAt: onThisPhone(dayAt(0)), deleted: 0, day: dayAt(0), mood: 1 }),
    {
      ...waiting(4, 'checkins', idFor(3, 1), 'insert', { updatedAt: onThisPhone(dayAt(1)), deleted: 0, day: dayAt(1), mood: 2 }, 1),
      original_stamp: fromServer(dayAt(1)),
      server_stamp: fromServer(dayAt(1)),
      changes_after: JSON.stringify({ id: idFor(3, 1), mood: 2 }),
    },
    waiting(5, 'consents', aiConsentWithoutHealth, 'insert', { purpose: 'ai_logging', granted: 1 }),
    ...(version >= 6 ? [waiting(7, 'weekly_answers', idFor(6, 0), 'update', { weekStart: dayAt(0), socialDays: 0 })] : []),
  ]
  return {
    profile: [
      deletedRow({ id: idFor(101, 0), birth_year: 1955, sex: 'male', height_cm: 180, wheelchair: 0, typical_day: 'onMyFeet', region: 'DE', language: 'en', hide_weight: 0 }),
      {
        id: version < 15 ? profileIdBeforeSync : idFor(1, 0),
        birth_year: 1961,
        sex: 'female',
        height_cm: 163.5,
        wheelchair: 0,
        typical_day: 'mostlySitting',
        region: 'AZ',
        language: 'az',
        hide_weight: 1,
        updated_at: onThisPhone(dayAt(0)),
        deleted: 0,
        device_id: deviceId,
      },
    ],
    consents: [
      consent(0, dayAt(0), 'aiLogging', '0.1-az', 1, null),
      consent(1, dayAt(1), 'healthProcessing', '0.1-az', 1, 'az'),
      consent(2, dayAt(2), 'aiLogging', '0.1-az', 1, null),
      consent(3, dayAt(2), 'productImprovement', '0.1-az', 0, null),
      // Deleted, and newer than the live answers: it must not decide the market (migration 8) or wait for the server.
      { ...consent(4, dayAt(3), 'healthProcessing', '0.1-eu', 1, 'en'), deleted: 1 },
    ],
    onboarding_state: [
      { id: 1, current_step: 'done', answers: JSON.stringify({ name: inventedText, smokes: null }), completed_at: now, updated_at: now },
    ],
    checkins: checkIns(days),
    sync_outbox: outbox,
    sync_state: [
      { key: 'device.id', value: deviceId },
      { key: 'cursor.checkins', value: JSON.stringify({ updatedAt: fromServer(dayAt(1)), id: idFor(3, 1) }) },
      { key: 'outbox.sequence', value: '9' },
      ...(version >= 20 ? [{ key: 'cursor.setup_answers', value: fromServer(dayAt(1)) }, { key: 'fullPull.setup_answers', value: JSON.stringify([idFor(17, 0)]) }] : []),
    ],
    food_days: foodDays(days),
    weekly_answers: weeklyAnswers,
    periodic_answers: periodicAnswers,
    focus,
    weekly_review_state: [{ key: 'draft.who5', value: JSON.stringify({ note: inventedText }), updated_at: now }],
    user_settings: [deletedRow({ id: idFor(109, 0), consent_market: 'jp' }), { id: idFor(9, 0), consent_market: 'az', updated_at: now, deleted: 0, device_id: deviceId }],
    tobacco: [
      deletedRow({
        id: idFor(111, 0),
        status: 'never',
        quit_date: null,
        products: '["pipe"]',
        smoking_at_home: 1,
        answered_on: dayAt(1),
        stopped_ago: null,
      }),
      {
        id: idFor(11, 0),
        status: 'quitting',
        quit_date: dayAt(5),
        products: '["cigarettes","vape"]',
        smoking_at_home: 0,
        answered_on: dayAt(5),
        stopped_ago: 'under1',
        updated_at: now,
        deleted: 0,
        device_id: deviceId,
      },
    ],
    focus_days: focusDays,
    health_numbers: [...Array.from({ length: 6 }, (_, index): Row => ({
      id: idFor(14, index),
      ...((index % 2 === 0
        ? { number_type: 'blood_pressure', value: 128, value_secondary: 79, unit: 'mmHg' }
        : { number_type: 'ldl_cholesterol', value: 3.1, value_secondary: null, unit: 'mmol/L' }) as Row),
      measured_on: dayAt(index),
      in_target_range: 'not_sure',
      source: 'manual',
      // Before migration 17 a live reading could have no save time.
      saved_at: version < 17 && index === 1 ? null : onThisPhone(dayAt(index)),
      date_set_on: index === 2 ? null : dayAt(index),
      updated_at: onThisPhone(dayAt(index)),
      deleted: index === 4 ? 1 : 0,
      device_id: deviceId,
    })),
      ...(version >= 27
        ? [
            {
              id: idFor(14, 6), number_type: 'blood_pressure', unit: 'mmHg', measured_on: dayAt(6), measured_at: onThisPhone(dayAt(6)), source: 'health',
              imported_value: 131, imported_value_secondary: 84, saved_at: now, updated_at: now, deleted: 0, device_id: deviceId,
            },
            // Deleted in the app: only the time is left.
            { id: idFor(14, 7), measured_at: onThisPhone(dayAt(5)), updated_at: now, deleted: 1, device_id: deviceId },
          ]
        : []),
    ],
    health_number_settings: [
      deletedRow({
        id: idFor(115, 0),
        blood_sugar_left_out: 0,
        blood_sugar_left_out_on: dayAt(1),
        glucose_unit: 'mg/dL',
        hba1c_unit: 'percent',
        cholesterol_unit: 'mmol/L',
      }),
      {
        id: idFor(15, 0),
        blood_sugar_left_out: 1,
        blood_sugar_left_out_on: dayAt(3),
        glucose_unit: 'mmol/L',
        hba1c_unit: 'percent',
        cholesterol_unit: 'mg/dL',
        updated_at: now,
        deleted: 0,
        device_id: deviceId,
      },
    ],
    score_snapshots: Array.from({ length: days }, (_, index) => ({
      id: idFor(16, index),
      day: dayAt(index),
      score: 40 + (index % 50),
      measured_count: 7,
      config_version: '1',
      pillar_fractions: '{"activity":0.62,"sleep":0.5}',
      updated_at: onThisPhone(dayAt(index)),
      deleted: index % 11 === 10 ? 1 : 0,
      device_id: deviceId,
    })),
    setup_answers: [
      deletedRow({ id: idFor(117, 0), question: 'alcohol', answer: 'yes' }),
      { id: idFor(17, 0), question: 'alcohol', answer: 'noOrRarely', updated_at: now, deleted: 0, device_id: deviceId },
      { id: idFor(17, 1), question: 'main_focus', answer: 'sleep', updated_at: now, deleted: 0, device_id: deviceId },
      ...(version >= 26 ? [{ id: idFor(17, 2), question: 'alcohol_days', answer: 'notSure', updated_at: now, deleted: 0, device_id: deviceId }] : []),
    ],
    health_daily: [
      deletedRow({ id: idFor(119, 0), day: dayAt(3), weight_kg: 71.2, weight_deleted: 0, date_was_wrong: 0 }),
      { id: idFor(19, 0), day: dayAt(3), weight_kg: 70.4, weight_deleted: 0, date_was_wrong: 1, updated_at: now, deleted: 0, device_id: deviceId },
      { id: idFor(19, 1), day: dayAt(2), weight_kg: null, weight_deleted: 1, date_was_wrong: 0, updated_at: now, deleted: 0, device_id: deviceId },
    ],
    recorded_strength_days: Array.from({ length: Math.min(days, 49) }, (_, index): Row => ({ day: dayAt(index), has_strength: index % 3 === 0 ? 1 : 0 })),
    review_days: [
      deletedRow({ id: idFor(118, 0), from_day: dayAt(2), day: 'sat' }),
      { id: idFor(18, 0), from_day: dayAt(2), day: 'mon', updated_at: now, deleted: 0, device_id: deviceId },
    ],
  }
}

/** The columns named here, per table. */
export const inventedColumns = (version: number): Record<string, Set<string>> =>
  Object.fromEntries(Object.entries(allRows(version, 20)).map(([table, rows]) => [table, new Set(rows.flatMap((row) => Object.keys(row)))]))

const columnsOf = async (db: SqlDatabase, table: string): Promise<string[]> =>
  (await db.getAll<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`)).map(({ name }) => name)

/** Fills a file that is at `version`, in one transaction. */
export const fillWithInventedRows = async (db: SqlDatabase, version: number, days: number): Promise<void> => {
  await db.transaction(async (transaction) => {
    for (const [table, rows] of Object.entries(allRows(version, days))) {
      const columns = (await columnsOf(transaction, table)).filter((column) => rows.some((row) => column in row))
      if (columns.length === 0) continue
      // Migrations write to these two themselves; the rows of a used phone replace what an empty file got.
      if (table === 'sync_outbox' || table === 'sync_state') await transaction.execute(`DELETE FROM ${table}`)
      const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`
      for (const row of rows) await transaction.run(sql, columns.map((column) => row[column] ?? null))
    }
  })
}
