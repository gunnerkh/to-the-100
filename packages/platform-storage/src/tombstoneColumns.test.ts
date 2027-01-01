import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

// RF-297: what a deleted row still holds, read from real rows after every migration. A new table or column fails here until
// it has a filled-in example below, and then until a tombstone empties it or it is a key or kept with a reason.
// The server's own guard is pgTAP 19_tombstone_content.

type Row = Readonly<Record<string, string | number | null>>

const syncColumns = ['id', 'updated_at', 'deleted', 'device_id']

/** Says which day, week or question the row is about, so another phone knows what was deleted. */
const naturalKeys: Readonly<Record<string, string>> = {
  checkins: 'day',
  weekly_answers: 'week_start',
  food_days: 'day',
  focus: 'week_start',
  score_snapshots: 'day',
  health_daily: 'day',
  setup_answers: 'question',
  review_days: 'from_day',
}

const keptColumns: Readonly<Record<string, { columns: readonly string[]; reason: string }>> = {
  profile: {
    columns: ['birth_year', 'sex', 'height_cm', 'wheelchair', 'typical_day', 'region', 'language', 'hide_weight'],
    reason: 'The app never deletes a profile: a field is emptied on the live row, and the whole row goes with the account.',
  },
  consents: {
    columns: ['purpose', 'version', 'granted', 'recorded_at', 'language', 'phone_decided_at', 'made_after', 'order_unknown_with'],
    reason: 'The history of decisions: a change is a new row, and no row is ever deleted.',
  },
  user_settings: {
    columns: ['consent_market'],
    reason: 'The market whose agreement text counts. The app never deletes it.',
  },
  health_numbers: {
    columns: ['measured_at'],
    reason: 'The "deleted here" mark: without the time, the same reading would be copied from the health app again.',
  },
}

/** Tables without deleted rows: they never sync, or hold what waits to be synced. A row that goes is really removed. */
const tablesWithoutTombstones = ['onboarding_state', 'recorded_strength_days', 'sync_outbox', 'sync_state', 'weekly_review_state']

/** Live rows with something in every column. More than one where the table's own rules keep two columns apart. */
const filledRows: Readonly<Record<string, readonly Row[]>> = {
  profile: [
    { birth_year: 1970, sex: 'female', height_cm: 170, wheelchair: 1, typical_day: 'sitting', region: 'AZ', language: 'az', hide_weight: 1 },
  ],
  consents: [
    {
      purpose: 'health_processing',
      version: '1.0-en',
      granted: 1,
      recorded_at: '2027-01-01T10:00:00.000Z',
      language: 'en',
      phone_decided_at: '2027-01-01T10:00:00.000Z',
      made_after: 'consent-1',
      order_unknown_with: 'consent-2',
    },
  ],
  user_settings: [{ consent_market: 'eu' }],
  checkins: [
    {
      day: '2027-01-01',
      mood: 2,
      mood_tags: '["lonely"]',
      rested: 3,
      drinks: 2,
      smoke_free: 1,
      good_groups: '["vegetables"]',
      limit_answer: 1,
      limit_groups: '["sweets"]',
      extras: '["gratitude"]',
      sleep_start: '23:00',
      sleep_end: '07:00',
      done_at: '2027-01-01T20:00:00.000Z',
      sleep_sync: 1,
      sleep_cleared: 1,
      drinks_from_log: 1,
    },
  ],
  weekly_answers: [
    {
      week_start: '2026-12-28',
      social_days: 3,
      call_share: 0.5,
      strength_days: 2,
      sitting_hours: 6,
      tv_hours: 2,
      cigarettes: 40,
      completed_at: '2027-01-01T20:00:00.000Z',
    },
  ],
  food_days: [
    { day: '2027-01-01', good_groups: '["fruit"]', limit_groups: '["sweets"]', source: 'photo', alcohol_grams: 24, log_count: 2, logged_on_other_phone: 1 },
  ],
  periodic_answers: [{ answer_type: 'weight', answered_on: '2027-01-01', value: 80, item_answers: '[4]', date_was_wrong: 1 }],
  focus: [
    {
      week_start: '2026-12-28',
      pillar: 'activity',
      action: 'walk',
      progress_days: 3,
      dismissed_pillars: '["sleep"]',
      counts_from: '2026-12-30',
    },
  ],
  focus_days: [{ week_start: '2026-12-28', day: '2027-01-01', action: 'walk', source: 'tap', marked_on: '2027-01-01' }],
  tobacco: [
    { status: 'quitting', quit_date: '2027-01-10', products: '["cigarettes"]', smoking_at_home: 1, answered_on: '2027-01-01', stopped_ago: 'under1' },
  ],
  health_number_settings: [
    { blood_sugar_left_out: 1, blood_sugar_left_out_on: '2027-01-01', glucose_unit: 'mg/dL', hba1c_unit: 'percent', cholesterol_unit: 'mg/dL' },
  ],
  health_numbers: [
    {
      number_type: 'blood_pressure',
      value: 120,
      value_secondary: 80,
      unit: 'mmHg',
      measured_on: '2027-01-01',
      in_target_range: 'yes',
      source: 'manual',
      saved_at: '2027-01-01T10:00:00.000Z',
      date_set_on: '2027-01-01',
    },
    {
      number_type: 'blood_pressure',
      unit: 'mmHg',
      measured_on: '2027-01-01',
      in_target_range: 'yes',
      source: 'health',
      saved_at: '2027-01-01T10:00:00.000Z',
      date_set_on: '2027-01-01',
      measured_at: '2027-01-01T09:00:00.000Z',
      imported_value: 120,
      imported_value_secondary: 80,
    },
  ],
  score_snapshots: [{ day: '2027-01-01', score: 62, measured_count: 7, config_version: '1.0', pillar_fractions: '{"food":0.5}' }],
  health_daily: [
    { day: '2027-01-01', weight_kg: 80, date_was_wrong: 1 },
    { day: '2027-01-02', weight_deleted: 1, date_was_wrong: 1 },
  ],
  setup_answers: [{ question: 'alcohol', answer: 'yes' }],
  review_days: [{ from_day: '2027-01-01', day: 'sun' }],
}

const isEmpty = (value: unknown) => value === null || value === 0 || value === '[]' || value === '{}'

let db: SqlDatabase

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

const columnsOf = async (table: string) => (await db.getAll<{ name: string }>(`PRAGMA table_info(${table})`)).map(({ name }) => name)

const insert = (table: string, row: Row) =>
  db.run(`INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`, Object.values(row))

/** The columns of the examples that still hold something, sync columns aside, once each example is a deleted row. */
const heldByTombstones = async (table: string, deletedFrom: 'live' | 'the start') => {
  for (const [index, row] of (filledRows[table] ?? []).entries()) {
    await insert(table, { id: `row-${index}`, updated_at: 't', device_id: 'phone-1', deleted: deletedFrom === 'live' ? 0 : 1, ...row })
    // Never for a row that arrived deleted: this update has a trigger of its own, which would hide a missing insert trigger.
    if (deletedFrom === 'live') await db.run(`UPDATE ${table} SET deleted = 1 WHERE id = ?`, [`row-${index}`])
  }
  const rows = await db.getAll<Row>(`SELECT * FROM ${table} WHERE deleted = 1`)
  expect(rows).toHaveLength(filledRows[table]?.length ?? 0)
  const held = rows.flatMap((row) => Object.keys(row).filter((column) => !syncColumns.includes(column) && !isEmpty(row[column])))
  return [...new Set(held)].sort()
}

describe('what a deleted row still holds', () => {
  it('every table with deleted rows has an example, and the others are named', async () => {
    const tables = (await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map(({ name }) => name)
    const withTombstones: string[] = []
    for (const table of tables) if ((await columnsOf(table)).includes('deleted')) withTombstones.push(table)
    expect(withTombstones.sort()).toEqual(Object.keys(filledRows).sort())
    expect(tables.filter((table) => !withTombstones.includes(table)).sort()).toEqual(tablesWithoutTombstones)
  })

  describe.each(Object.keys(filledRows))('%s', (table) => {
    it('the examples fill in every column', async () => {
      const filled = (filledRows[table] ?? []).flatMap((row) => Object.keys(row).filter((column) => !isEmpty(row[column])))
      expect([...new Set(filled)].sort()).toEqual((await columnsOf(table)).filter((column) => !syncColumns.includes(column)).sort())
    })

    it.each(['live', 'the start'] as const)('deleted from %s: only its key and what is kept with a reason', async (deletedFrom) => {
      const allowed = [naturalKeys[table], ...(keptColumns[table]?.columns ?? [])].filter((column) => column !== undefined)
      expect(await heldByTombstones(table, deletedFrom)).toEqual(allowed.sort())
    })
  })
})
