import { focusWeekMaxDays } from '@tothe100/core-scoring'

// What a tombstone keeps (Dr. Fatima, Export privacy check R2; architecture 5.3.5): id, the natural key, deleted,
// updated_at and device_id. Every other column is content and is emptied the moment a row becomes a tombstone, on
// every path (a delete on this phone, a rekey, markDeleted, a tombstone pulled from the server) and for tombstones
// already stored (migrations 9 and 10). The server does the same (apps/backend 20261214100000_tombstone_content).
//
// Values are SQL literals: NULL, or the column's empty default ('[]', 0) where the column is NOT NULL.

type ContentColumns = Readonly<Record<string, Readonly<Record<string, string>>>>

// Migration 9, frozen: the columns that could be emptied before the server and migration 10 allowed null in
// food_days.source, periodic_answers.answer_type, answered_on and value, and focus.pillar and action.
const migration9Content: ContentColumns = {
  checkins: {
    mood: 'NULL',
    mood_tags: 'NULL',
    rested: 'NULL',
    drinks: 'NULL',
    smoke_free: 'NULL',
    good_groups: 'NULL',
    limit_answer: 'NULL',
    limit_groups: 'NULL',
    extras: 'NULL',
    sleep_start: 'NULL',
    sleep_end: 'NULL',
    done_at: 'NULL',
  },
  food_days: {
    good_groups: "'[]'",
    limit_groups: "'[]'",
    alcohol_grams: '0',
    log_count: '0',
  },
  weekly_answers: {
    social_days: 'NULL',
    call_share: 'NULL',
    strength_days: 'NULL',
    sitting_hours: 'NULL',
    tv_hours: 'NULL',
    cigarettes: 'NULL',
    completed_at: 'NULL',
  },
  periodic_answers: {
    item_answers: 'NULL',
  },
  focus: {
    progress_days: '0',
    dismissed_pillars: "'[]'",
  },
}

// Migration 10, frozen: the three rebuilt tables with every content column (their triggers are re-created).
const migration10Content: ContentColumns = {
  food_days: {
    good_groups: "'[]'",
    limit_groups: "'[]'",
    source: 'NULL',
    alcohol_grams: '0',
    log_count: '0',
  },
  periodic_answers: {
    // No natural key, so the type and the date are content too.
    answer_type: 'NULL',
    answered_on: 'NULL',
    value: 'NULL',
    item_answers: 'NULL',
  },
  focus: {
    pillar: 'NULL',
    action: 'NULL',
    progress_days: '0',
    dismissed_pillars: "'[]'",
  },
}

// Migration 11, frozen: the local copy of `tobacco` (architecture 6.3). The same content list as the server's
// `private.tombstone_content_columns('tobacco')`, plus the two columns Gunduz adds there (`answered_on`, `stopped_ago`).
const migration11Content: ContentColumns = {
  tobacco: {
    status: 'NULL',
    quit_date: 'NULL',
    products: "'[]'",
    smoking_at_home: 'NULL',
    answered_on: 'NULL',
    stopped_ago: 'NULL',
  },
}

// Migration 13, frozen: focus gains `counts_from` (its triggers are re-created), and the new `focus_days` table. The
// same lists as the server's `private.tombstone_content_columns` (20261216100000_focus_days). focus_days has no
// natural key, so the week and the day are content too.
const migration13Content: ContentColumns = {
  focus: {
    ...migration10Content.focus,
    counts_from: 'NULL',
  },
  focus_days: {
    week_start: 'NULL',
    day: 'NULL',
    action: 'NULL',
    source: 'NULL',
    marked_on: 'NULL',
  },
}

// The health numbers migration, frozen: the local copies of the server's health_numbers and health_number_settings
// (20261217100000_health_numbers_entry), with the same content lists. Neither has a natural key column (settings has
// one live row), so every column but the sync fields is content.
const healthNumbersContent: ContentColumns = {
  health_numbers: {
    number_type: 'NULL',
    value: 'NULL',
    value_secondary: 'NULL',
    unit: 'NULL',
    measured_on: 'NULL',
    in_target_range: 'NULL',
    source: 'NULL',
    saved_at: 'NULL',
  },
  health_number_settings: {
    blood_sugar_left_out: 'NULL',
    blood_sugar_left_out_on: 'NULL',
    glucose_unit: 'NULL',
    hba1c_unit: 'NULL',
    cholesterol_unit: 'NULL',
  },
}

// Migration 16, frozen: the local copy of the server's score_snapshots (RF-23), with the server's content list
// (`private.tombstone_content_columns('score_snapshots')`, 20261217100000). `day` is the natural key and stays.
const scoreSnapshotsContent: ContentColumns = {
  score_snapshots: {
    score: 'NULL',
    measured_count: 'NULL',
    config_version: 'NULL',
    pillar_fractions: "'{}'",
  },
}

// Migration 19, frozen: food_days gains `logged_on_other_phone`, which only this phone has (its triggers are re-created).
const foodDayMarkContent: ContentColumns = {
  food_days: {
    ...migration10Content.food_days,
    logged_on_other_phone: '0',
  },
}

// Migration 20, frozen: the local copies of the server's setup_answers and review_days (20270106100000), with the same
// content lists. The question and `from_day` are natural keys and stay.
const setupAnswersContent: ContentColumns = {
  setup_answers: {
    answer: 'NULL',
  },
  review_days: {
    day: 'NULL',
  },
}

// Migration 21, frozen: checkins gains `sleep_sync`, which only this phone has (its triggers are re-created).
const sleepTimesContent: ContentColumns = {
  checkins: {
    ...migration9Content.checkins,
    sleep_sync: '0',
  },
}

// Migration 22, frozen: checkins gains `sleep_cleared` (its triggers are re-created).
const sleepClearedContent: ContentColumns = {
  checkins: {
    ...sleepTimesContent.checkins,
    sleep_cleared: 'NULL',
  },
}

// Migration 30, frozen: checkins gains `drinks_from_log`, which only this phone has (its triggers are re-created).
const drinksFromLogContent: ContentColumns = {
  checkins: {
    ...sleepClearedContent.checkins,
    drinks_from_log: 'NULL',
  },
}

// Migration 24, frozen: the local copy of the server's health_daily, the weight columns only. `day` is the natural key and stays.
const healthDailyContent: ContentColumns = {
  health_daily: {
    weight_kg: 'NULL',
    weight_deleted: '0',
  },
}

// RF-238, frozen: health_numbers gains `date_set_on` (its triggers are re-created).
const readingDateSetContent: ContentColumns = {
  health_numbers: {
    ...healthNumbersContent.health_numbers,
    date_set_on: 'NULL',
  },
}

// Migration 27, frozen: health_numbers is rebuilt for blood pressure from the health app, with two columns only this phone
// has. `measured_at` isn't content: on a tombstone it is the "deleted here" mark (healthNumbersRepository.ts).
const importedReadingContent: ContentColumns = {
  health_numbers: {
    ...readingDateSetContent.health_numbers,
    imported_value: 'NULL',
    imported_value_secondary: 'NULL',
  },
}

// Migration 28, frozen: both tables with a weight gain `date_was_wrong` (their triggers are re-created).
const weightDateContent: ContentColumns = {
  health_daily: {
    ...healthDailyContent.health_daily,
    date_was_wrong: '0',
  },
  periodic_answers: {
    ...migration10Content.periodic_answers,
    date_was_wrong: '0',
  },
}

// The content columns as the latest migration leaves them. A change here needs a migration that re-creates the
// table's triggers (tombstoneContentStatements) and empties its stored tombstones.
export const tombstoneContent: ContentColumns = {
  ...migration9Content,
  ...migration10Content,
  ...migration11Content,
  ...migration13Content,
  ...healthNumbersContent,
  ...scoreSnapshotsContent,
  ...foodDayMarkContent,
  ...setupAnswersContent,
  ...sleepTimesContent,
  ...sleepClearedContent,
  ...healthDailyContent,
  ...readingDateSetContent,
  ...importedReadingContent,
  ...weightDateContent,
  ...drinksFromLogContent,
}

// The columns migration 10 relaxes: NOT NULL is gone, and CHECK (deleted = 1 OR <column> IS NOT NULL) keeps them
// required on a live row.
export const tombstoneNullColumns: Readonly<Record<string, readonly string[]>> = {
  food_days: ['source'],
  periodic_answers: ['answer_type', 'answered_on', 'value'],
  focus: ['pillar', 'action'],
}

const assignments = (content: Readonly<Record<string, string>>) =>
  Object.entries(content)
    .map(([column, value]) => `${column} = ${value}`)
    .join(', ')

// True while any content column still holds something: the guard that stops the trigger from firing on its own write.
const holdsContent = (content: Readonly<Record<string, string>>) =>
  Object.entries(content)
    .map(([column, value]) => `NEW.${column} IS NOT ${value}`)
    .join(' OR ')

// Two triggers per table (an update that makes or rewrites a tombstone, and an inserted tombstone), then the backfill.
const tombstoneContentStatements = (content: ContentColumns): string[] =>
  Object.entries(content).flatMap(([table, columns]) => [
    `CREATE TRIGGER ${table}_tombstone_clear_update AFTER UPDATE ON ${table}
     WHEN NEW.deleted = 1 AND (${holdsContent(columns)})
     BEGIN UPDATE ${table} SET ${assignments(columns)} WHERE id = NEW.id; END`,
    `CREATE TRIGGER ${table}_tombstone_clear_insert AFTER INSERT ON ${table}
     WHEN NEW.deleted = 1 AND (${holdsContent(columns)})
     BEGIN UPDATE ${table} SET ${assignments(columns)} WHERE id = NEW.id; END`,
    `UPDATE ${table} SET ${assignments(columns)} WHERE deleted = 1`,
  ])

export const migration9Statements = (): string[] => tombstoneContentStatements(migration9Content)


// SQLite cannot drop NOT NULL, so the three tables are rebuilt: the new table (same columns and checks as migrations 5
// and 6, minus NOT NULL on the six columns), copy, drop, rename. Dropping a table drops its indexes and migration 9's
// triggers, so both are created again, the triggers with every content column; then stored tombstones are emptied.
// Everything runs in the migration's one transaction.
const dayCheck = (column: string) => `CHECK (${column} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')`

const rebuiltTables: readonly { table: string; create: string; columns: string; indexes: readonly string[] }[] = [
  {
    table: 'food_days',
    create: `CREATE TABLE food_days_rebuild (
        id TEXT PRIMARY KEY NOT NULL,
        day TEXT NOT NULL ${dayCheck('day')},
        good_groups TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(good_groups) AND json_type(good_groups) = 'array'),
        limit_groups TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(limit_groups) AND json_type(limit_groups) = 'array'),
        source TEXT CHECK (source IN ('tap', 'photo', 'voice')),
        alcohol_grams REAL NOT NULL DEFAULT 0 CHECK (alcohol_grams >= 0 AND alcohol_grams <= 2000),
        log_count INTEGER NOT NULL DEFAULT 0 CHECK (log_count >= 0),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT,
        CHECK (deleted = 1 OR source IS NOT NULL)
      ) STRICT`,
    columns: 'id, day, good_groups, limit_groups, source, alcohol_grams, log_count, updated_at, deleted, device_id',
    indexes: ['CREATE UNIQUE INDEX food_days_day_live ON food_days (day) WHERE deleted = 0'],
  },
  {
    table: 'periodic_answers',
    create: `CREATE TABLE periodic_answers_rebuild (
        id TEXT PRIMARY KEY NOT NULL,
        answer_type TEXT CHECK (answer_type IN ('who5', 'purpose', 'close_people', 'groups', 'waist', 'weight')),
        answered_on TEXT ${dayCheck('answered_on')},
        value REAL CHECK (value >= 0),
        item_answers TEXT CHECK (
          item_answers IS NULL OR (json_valid(item_answers) AND json_type(item_answers) = 'array' AND json_array_length(item_answers) <= 10)
        ),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT,
        CHECK (answer_type <> 'weight' OR value BETWEEN 20 AND 400),
        CHECK (deleted = 1 OR answer_type IS NOT NULL),
        CHECK (deleted = 1 OR answered_on IS NOT NULL),
        CHECK (deleted = 1 OR value IS NOT NULL)
      ) STRICT`,
    columns: 'id, answer_type, answered_on, value, item_answers, updated_at, deleted, device_id',
    indexes: ['CREATE INDEX periodic_answers_type_day ON periodic_answers (answer_type, answered_on)'],
  },
  {
    table: 'focus',
    create: `CREATE TABLE focus_rebuild (
        id TEXT PRIMARY KEY NOT NULL,
        week_start TEXT NOT NULL ${dayCheck('week_start')},
        pillar TEXT CHECK (pillar IN (
          'activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
          'familyFriends', 'alcohol', 'body', 'mood', 'purpose'
        )),
        action TEXT CHECK (length(action) BETWEEN 1 AND 64),
        progress_days INTEGER NOT NULL DEFAULT 0 CHECK (progress_days BETWEEN 0 AND 10),
        dismissed_pillars TEXT NOT NULL DEFAULT '[]' CHECK (
          json_valid(dismissed_pillars) AND json_type(dismissed_pillars) = 'array' AND json_array_length(dismissed_pillars) <= 11
        ),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT,
        CHECK (deleted = 1 OR pillar IS NOT NULL),
        CHECK (deleted = 1 OR action IS NOT NULL)
      ) STRICT`,
    columns: 'id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at, deleted, device_id',
    indexes: ['CREATE UNIQUE INDEX focus_week_live ON focus (week_start) WHERE deleted = 0'],
  },
]

export const migration10Statements = (): string[] => [
  ...rebuiltTables.flatMap(({ table, create, columns, indexes }) => [
    create,
    `INSERT INTO ${table}_rebuild (${columns}) SELECT ${columns} FROM ${table}`,
    `DROP TABLE ${table}`,
    `ALTER TABLE ${table}_rebuild RENAME TO ${table}`,
    ...indexes,
  ]),
  ...tombstoneContentStatements(migration10Content),
]

// The tobacco table (architecture 6.3; 5.3.5 "Rule for later"): `status` is nullable, so a tombstone can be empty, and
// CHECK (deleted = 1 OR status IS NOT NULL) keeps it required on a live row, as on the server (#158). One live row.
// `quit_date` is set only while a plan is active (`quitting`) or after one finished (`former`). `answered_on` is the
// check-in day of the last real tobacco answer (the 13-month re-check, scoring spec 5); `stopped_ago` is the onboarding
// "when did you stop" bucket. Both are server columns too (#165); the table syncs from migration 12.
export const migration11Statements = (): string[] => [
  `CREATE TABLE tobacco (
     id TEXT PRIMARY KEY NOT NULL,
     status TEXT CHECK (status IN ('never', 'former', 'current', 'quitting')),
     quit_date TEXT ${dayCheck('quit_date')},
     products TEXT NOT NULL DEFAULT '[]' CHECK (
       json_valid(products) AND json_type(products) = 'array' AND json_array_length(products) <= 10
     ),
     smoking_at_home INTEGER CHECK (smoking_at_home IN (0, 1)),
     answered_on TEXT ${dayCheck('answered_on')},
     stopped_ago TEXT CHECK (stopped_ago IN ('under1', '1to5', '5to15', 'over15')),
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR status IS NOT NULL),
     CHECK (deleted = 1 OR status <> 'quitting' OR quit_date IS NOT NULL)
   ) STRICT`,
  'CREATE UNIQUE INDEX tobacco_one_live ON tobacco (deleted) WHERE deleted = 0',
  ...tombstoneContentStatements(migration11Content),
]

// Migration 13 (architecture 5.3.6, H9): the phone copy of the server's 20261216100000_focus_days. The focus week
// maximum is core-scoring's `focusWeekMaxDays` (RF-71), the same value as the server's `public.focus_week_max_days()`.
// - `focus.counts_from`: the first day the current action counts after a mid-week change (K2). NULL = from week_start.
//   SQLite can add a nullable column with a CHECK, so focus is not rebuilt; its tombstone triggers are dropped and
//   created again with `counts_from` in the content list (no stored tombstone can hold a value: the column is new).
// - `focus_days`: one row per counted focus day, no natural key (like periodic_answers), the same checks as the server.
//   Every content column is nullable because a tombstone keeps none of it; a live row needs all of them.
// Nothing is queued: the column is new and the table is empty.
export const migration13Statements = (): string[] => [
  `ALTER TABLE focus ADD COLUMN counts_from TEXT CHECK (
     counts_from IS NULL OR (
       counts_from GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
       AND counts_from >= week_start
       AND counts_from < date(week_start, '+${focusWeekMaxDays} days')
     )
   )`,
  'DROP TRIGGER focus_tombstone_clear_update',
  'DROP TRIGGER focus_tombstone_clear_insert',
  `CREATE TABLE focus_days (
     id TEXT PRIMARY KEY NOT NULL,
     week_start TEXT ${dayCheck('week_start')},
     day TEXT ${dayCheck('day')},
     action TEXT CHECK (length(action) BETWEEN 1 AND 64),
     source TEXT CHECK (source IN ('tap', 'automatic')),
     marked_on TEXT ${dayCheck('marked_on')},
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR week_start IS NOT NULL),
     CHECK (deleted = 1 OR day IS NOT NULL),
     CHECK (deleted = 1 OR action IS NOT NULL),
     CHECK (deleted = 1 OR source IS NOT NULL),
     CHECK (deleted = 1 OR marked_on IS NOT NULL),
     CHECK (day >= week_start AND day < date(week_start, '+${focusWeekMaxDays} days')),
     CHECK (marked_on >= day AND marked_on <= date(day, '+1 day') AND (source <> 'automatic' OR marked_on = day))
   ) STRICT`,
  'CREATE INDEX focus_days_week_live ON focus_days (week_start) WHERE deleted = 0',
  ...tombstoneContentStatements(migration13Content),
]

// Health numbers (F7; architecture 5.3.7; Dr. Fatima's ruling of 5 Dec 2026; decision 67): the phone copies of the
// server's tables, with the same checks. Values stay as entered, in their unit; the block and confirm bands are in
// @tothe100/core-health-numbers, not here. No photo or file column: a lab photo is never kept (decision 67).
// - `health_numbers`: no natural key (several readings a day are fine), so every content column is nullable for the
//   tombstone and required on a live row. The target answer is required too (ruling 5).
// - `health_number_settings`: one live row, the "Leave blood sugar out of my score" flag with its date (no reason, ruling
//   9) and the remembered unit per number (ruling 1).
// Both are health data (class `health`). Nothing is queued: the tables are new.
// The phone's health_numbers table. `liveSavedAt` adds the live-row check on `saved_at` (RF-72, migration 17); without
// it this is migration 14's table, frozen.
const healthNumbersTable = (table: string, liveSavedAt: boolean): string =>
  `CREATE TABLE ${table} (
     id TEXT PRIMARY KEY NOT NULL,
     number_type TEXT CHECK (number_type IN (
       'blood_pressure', 'hba1c', 'fasting_glucose', 'ldl_cholesterol', 'non_hdl_cholesterol'
     )),
     value REAL CHECK (value > 0),
     value_secondary REAL CHECK (value_secondary > 0),
     unit TEXT CHECK (unit IN ('mmHg', 'percent', 'mmol/mol', 'mmol/L', 'mg/dL')),
     measured_on TEXT ${dayCheck('measured_on')},
     in_target_range TEXT CHECK (in_target_range IN ('yes', 'no', 'not_sure')),
     source TEXT CHECK (source IN ('manual', 'lab_photo')),
     saved_at TEXT,
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR number_type IS NOT NULL),
     CHECK (deleted = 1 OR value IS NOT NULL),
     CHECK (deleted = 1 OR unit IS NOT NULL),
     CHECK (deleted = 1 OR measured_on IS NOT NULL),
     CHECK (deleted = 1 OR in_target_range IS NOT NULL),
     CHECK (deleted = 1 OR source IS NOT NULL),${liveSavedAt ? '\n     CHECK (deleted = 1 OR saved_at IS NOT NULL),' : ''}
     CHECK ((number_type = 'blood_pressure') = (value_secondary IS NOT NULL)),
     CHECK (value_secondary IS NULL OR value_secondary < value),
     CHECK (number_type IS NULL OR unit IS NULL OR CASE number_type
       WHEN 'blood_pressure' THEN unit = 'mmHg'
       WHEN 'hba1c' THEN unit IN ('percent', 'mmol/mol')
       ELSE unit IN ('mmol/L', 'mg/dL')
     END)
   ) STRICT`

export const healthNumbersStatements = (): string[] => [
  healthNumbersTable('health_numbers', false),
  'CREATE INDEX health_numbers_type_day_live ON health_numbers (number_type, measured_on) WHERE deleted = 0',
  `CREATE TABLE health_number_settings (
     id TEXT PRIMARY KEY NOT NULL,
     blood_sugar_left_out INTEGER CHECK (blood_sugar_left_out IN (0, 1)),
     blood_sugar_left_out_on TEXT ${dayCheck('blood_sugar_left_out_on')},
     glucose_unit TEXT CHECK (glucose_unit IN ('mmol/L', 'mg/dL')),
     hba1c_unit TEXT CHECK (hba1c_unit IN ('percent', 'mmol/mol')),
     cholesterol_unit TEXT CHECK (cholesterol_unit IN ('mmol/L', 'mg/dL')),
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR blood_sugar_left_out IS NOT NULL),
     CHECK (deleted = 1 OR blood_sugar_left_out = (blood_sugar_left_out_on IS NOT NULL))
   ) STRICT`,
  'CREATE UNIQUE INDEX health_number_settings_one_live ON health_number_settings (deleted) WHERE deleted = 0',
  ...tombstoneContentStatements(healthNumbersContent),
]

// Migration 16 (RF-23, docs/architecture/rf-23-score-snapshots-plan.md section 2): the phone copy of the server's
// score_snapshots (20261128100300), with the same checks. One live row per check-in day (natural key `day`, the live-only
// unique index, as the server's score_snapshots_user_day_live_key). A row exists only for a day whose score has a number
// (Hirao Q1), so score, measured_count and config_version are required on a live row and null only on a tombstone.
// `pillar_fractions` holds the measured pillars only (an unmeasured pillar is absent, never 0: scoring spec 8, "New area
// added"); SQLite can't check its keys in a CHECK, so the repository and platform-sync's pull check do. Health data
// (class `health`). Nothing is queued: the table is new.
export const scoreSnapshotsStatements = (): string[] => [
  `CREATE TABLE score_snapshots (
     id TEXT PRIMARY KEY NOT NULL,
     day TEXT NOT NULL ${dayCheck('day')},
     score INTEGER CHECK (score BETWEEN 0 AND 100),
     measured_count INTEGER CHECK (measured_count BETWEEN 0 AND 11),
     config_version TEXT CHECK (length(config_version) BETWEEN 1 AND 16),
     pillar_fractions TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(pillar_fractions) AND json_type(pillar_fractions) = 'object'),
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR score IS NOT NULL),
     CHECK (deleted = 1 OR measured_count IS NOT NULL),
     CHECK (deleted = 1 OR config_version IS NOT NULL)
   ) STRICT`,
  'CREATE UNIQUE INDEX score_snapshots_day_live ON score_snapshots (day) WHERE deleted = 0',
  ...tombstoneContentStatements(scoreSnapshotsContent),
]

// Migration 17 (RF-72): a live reading needs `saved_at` (the export's "date saved", ruling 6), as on the server
// (20261231100000). SQLite cannot add a CHECK, so health_numbers is rebuilt: the new table, copy, drop, rename, then
// its index and tombstone triggers again (dropping a table drops both). A live row stored without a save time gets its
// `updated_at`, the server's backfill too, so the copy can't fail. Nothing is queued.
const healthNumbersColumns =
  'id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, saved_at, updated_at, deleted, device_id'

export const healthNumbersSavedAtStatements = (): string[] => [
  healthNumbersTable('health_numbers_rebuild', true),
  `INSERT INTO health_numbers_rebuild (${healthNumbersColumns})
   SELECT id, number_type, value, value_secondary, unit, measured_on, in_target_range, source,
          CASE WHEN deleted = 0 THEN coalesce(saved_at, updated_at) END, updated_at, deleted, device_id
   FROM health_numbers`,
  'DROP TABLE health_numbers',
  'ALTER TABLE health_numbers_rebuild RENAME TO health_numbers',
  'CREATE INDEX health_numbers_type_day_live ON health_numbers (number_type, measured_on) WHERE deleted = 0',
  ...tombstoneContentStatements({ health_numbers: healthNumbersContent.health_numbers ?? {} }),
]

// RF-157: every live day stored before this counts as logged on another phone, because nobody knows any more.
export const foodDayMarkStatements = (): string[] => [
  'ALTER TABLE food_days ADD COLUMN logged_on_other_phone INTEGER NOT NULL DEFAULT 0 CHECK (logged_on_other_phone IN (0, 1))',
  'DROP TRIGGER food_days_tombstone_clear_update',
  'DROP TRIGGER food_days_tombstone_clear_insert',
  ...tombstoneContentStatements(foodDayMarkContent),
  'UPDATE food_days SET logged_on_other_phone = 1 WHERE deleted = 0',
]

// Migration 20 (RF-210): the local copies of the server's setup_answers and review_days, with the same checks. One live
// row per question and per `from_day`. No upper limit on `from_day` here: the server has it, and the phone ignores a row
// too far ahead when it reads them. Nothing is queued: the tables are new, and the one-time copy of the setup answers
// waits for the first complete pull (setupAnswersRepository.ts).
export const setupAnswersStatements = (): string[] => [
  `CREATE TABLE setup_answers (
     id TEXT PRIMARY KEY NOT NULL,
     question TEXT NOT NULL CHECK (question IN ('alcohol', 'main_focus')),
     answer TEXT,
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR answer IS NOT NULL),
     CHECK (CASE question
       WHEN 'alcohol' THEN answer IN ('noOrRarely', 'yes')
       WHEN 'main_focus' THEN answer IN ('energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure')
     END)
   ) STRICT`,
  'CREATE UNIQUE INDEX setup_answers_question_live ON setup_answers (question) WHERE deleted = 0',
  `CREATE TABLE review_days (
     id TEXT PRIMARY KEY NOT NULL,
     from_day TEXT NOT NULL ${dayCheck('from_day')},
     day TEXT CHECK (day IN ('sat', 'sun', 'mon')),
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR day IS NOT NULL)
   ) STRICT`,
  'CREATE UNIQUE INDEX review_days_from_day_live ON review_days (from_day) WHERE deleted = 0',
  ...tombstoneContentStatements(setupAnswersContent),
]

// Migration 26 (2f): setup_answers takes the three alcohol questions, with the server's lists (20270117100000). SQLite can't
// change a CHECK, so the table is rebuilt as in migration 17, with its own index and triggers only: those of review_days
// are still there. An older app left out rows of the three questions, so the setup answers are downloaded again once.
// `fullPull.setup_answers` marks that download as a complete one, so it also removes what the server no longer has.
export const alcoholQuestionsStatements = (): string[] => [
  `CREATE TABLE setup_answers_rebuild (
     id TEXT PRIMARY KEY NOT NULL,
     question TEXT NOT NULL CHECK (question IN ('alcohol', 'main_focus', 'alcohol_days', 'alcohol_usual', 'alcohol_most')),
     answer TEXT,
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR answer IS NOT NULL),
     CHECK (CASE question
       WHEN 'alcohol' THEN answer IN ('noOrRarely', 'yes')
       WHEN 'main_focus' THEN answer IN ('energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure')
       WHEN 'alcohol_days' THEN answer IN ('lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure')
       WHEN 'alcohol_usual' THEN answer IN ('upTo1', '2', '3', '4to5', '6plus', 'notSure')
       WHEN 'alcohol_most' THEN answer IN ('none', 'upTo1', '2', '3', '4to5', '6plus', 'notSure')
     END)
   ) STRICT`,
  `INSERT INTO setup_answers_rebuild (id, question, answer, updated_at, deleted, device_id)
   SELECT id, question, answer, updated_at, deleted, device_id FROM setup_answers`,
  'DROP TABLE setup_answers',
  'ALTER TABLE setup_answers_rebuild RENAME TO setup_answers',
  'CREATE UNIQUE INDEX setup_answers_question_live ON setup_answers (question) WHERE deleted = 0',
  ...tombstoneContentStatements({ setup_answers: setupAnswersContent.setup_answers ?? {} }),
  // The mark first: it is only for a phone that has a position.
  `INSERT INTO sync_state (key, value)
   SELECT 'fullPull.setup_answers', '[]' FROM sync_state WHERE key = 'cursor.setup_answers'
   ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
  "DELETE FROM sync_state WHERE key = 'cursor.setup_answers'",
]

// Migration 21 (RF-210 part S): how the sleep times of a check-in stand against the account's (checkInRepository.ts,
// `sleepSync`). Times confirmed before this are marked 2: the account may not have them. Clearing the download position
// brings every check-in again once, now with the account's times.
export const sleepTimesStatements = (): string[] => [
  'ALTER TABLE checkins ADD COLUMN sleep_sync INTEGER NOT NULL DEFAULT 0 CHECK (sleep_sync IN (0, 1, 2))',
  'DROP TRIGGER checkins_tombstone_clear_update',
  'DROP TRIGGER checkins_tombstone_clear_insert',
  ...tombstoneContentStatements(sleepTimesContent),
  'UPDATE checkins SET sleep_sync = 2 WHERE deleted = 0 AND (sleep_start IS NOT NULL OR sleep_end IS NOT NULL)',
  "DELETE FROM sync_state WHERE key = 'cursor.checkins'",
]

// Migration 22 (architecture 5.3.12): whether the person removed the times a night had. 1 or nothing, never 0.
export const sleepClearedStatements = (): string[] => [
  'ALTER TABLE checkins ADD COLUMN sleep_cleared INTEGER CHECK (sleep_cleared = 1)',
  'DROP TRIGGER checkins_tombstone_clear_update',
  'DROP TRIGGER checkins_tombstone_clear_insert',
  ...tombstoneContentStatements(sleepClearedContent),
]

export const drinksFromLogStatements = (): string[] => [
  'ALTER TABLE checkins ADD COLUMN drinks_from_log INTEGER CHECK (drinks_from_log = 1)',
  'DROP TRIGGER checkins_tombstone_clear_update',
  'DROP TRIGGER checkins_tombstone_clear_insert',
  ...tombstoneContentStatements(drinksFromLogContent),
]

// Migration 24: the weight from Apple Health or Health Connect (architecture 5.3.4, H4). A live row without a weight is a
// day whose weight was replaced by a newer one, or deleted.
export const healthDailyStatements = (): string[] => [
  `CREATE TABLE health_daily (
     id TEXT PRIMARY KEY NOT NULL,
     day TEXT NOT NULL ${dayCheck('day')},
     weight_kg REAL CHECK (weight_kg BETWEEN 20 AND 400),
     weight_deleted INTEGER NOT NULL DEFAULT 0 CHECK (weight_deleted IN (0, 1)),
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (weight_deleted = 0 OR weight_kg IS NULL)
   ) STRICT`,
  'CREATE UNIQUE INDEX health_daily_day_live ON health_daily (day) WHERE deleted = 0',
  ...tombstoneContentStatements(healthDailyContent),
]

// RF-238: the check-in day in which a reading got its date. Clearing the download position brings the readings once more,
// with the days other phones stored while this one still had an older app. `fullPull` marks that download as complete, so a
// reading the server no longer has goes (syncClient `reconcile`): without a position the server can't say it expired. A
// phone that has never synced has none and gets no mark.
export const readingDateSetStatements = (): string[] => [
  `ALTER TABLE health_numbers ADD COLUMN date_set_on TEXT ${dayCheck('date_set_on')}`,
  'DROP TRIGGER health_numbers_tombstone_clear_update',
  'DROP TRIGGER health_numbers_tombstone_clear_insert',
  ...tombstoneContentStatements(readingDateSetContent),
  `INSERT INTO sync_state (key, value)
   SELECT 'fullPull.health_numbers', '[]' FROM sync_state WHERE key = 'cursor.health_numbers'
   ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
  "DELETE FROM sync_state WHERE key = 'cursor.health_numbers'",
]

// Migration 27 (2b; architecture 5.3.7, "the storage rule"): blood pressure from the health app, with the server's checks
// (20270118100000). `imported_value` and `imported_value_secondary` hold the numbers on the phone that read them; they never
// sync, so `value` stays empty as on the server. SQLite can't change a CHECK, so the table is rebuilt as in migration 17.
// The readings are downloaded once more, as in `readingDateSetStatements`: an older app left out those of another phone and
// stored their tombstones without the mark.
export const importedReadingStatements = (): string[] => [
  `CREATE TABLE health_numbers_rebuild (
     id TEXT PRIMARY KEY NOT NULL,
     number_type TEXT CHECK (number_type IN (
       'blood_pressure', 'hba1c', 'fasting_glucose', 'ldl_cholesterol', 'non_hdl_cholesterol'
     )),
     value REAL CHECK (value > 0),
     value_secondary REAL CHECK (value_secondary > 0),
     unit TEXT CHECK (unit IN ('mmHg', 'percent', 'mmol/mol', 'mmol/L', 'mg/dL')),
     measured_on TEXT ${dayCheck('measured_on')},
     in_target_range TEXT CHECK (in_target_range IN ('yes', 'no', 'not_sure')),
     source TEXT CHECK (source IN ('manual', 'lab_photo', 'health')),
     saved_at TEXT,
     date_set_on TEXT ${dayCheck('date_set_on')},
     measured_at TEXT,
     imported_value REAL CHECK (imported_value > 0),
     imported_value_secondary REAL CHECK (imported_value_secondary > 0),
     updated_at TEXT NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
     device_id TEXT,
     CHECK (deleted = 1 OR number_type IS NOT NULL),
     CHECK (deleted = 1 OR unit IS NOT NULL),
     CHECK (deleted = 1 OR measured_on IS NOT NULL),
     CHECK (deleted = 1 OR source IS NOT NULL),
     CHECK (deleted = 1 OR saved_at IS NOT NULL),
     CHECK (source <> 'health' OR number_type = 'blood_pressure'),
     CHECK (deleted = 1 OR (source = 'health') = (measured_at IS NOT NULL)),
     CHECK (deleted = 1 OR (source = 'health') = (value IS NULL)),
     CHECK (deleted = 1 OR source = 'health' OR in_target_range IS NOT NULL),
     CHECK (CASE WHEN source = 'health' THEN value_secondary IS NULL
       ELSE (number_type = 'blood_pressure') = (value_secondary IS NOT NULL) END),
     CHECK (value_secondary IS NULL OR value_secondary < value),
     CHECK (imported_value IS NULL OR source = 'health'),
     CHECK ((imported_value IS NULL) = (imported_value_secondary IS NULL)),
     CHECK (imported_value IS NULL OR imported_value_secondary < imported_value),
     CHECK (number_type IS NULL OR unit IS NULL OR CASE number_type
       WHEN 'blood_pressure' THEN unit = 'mmHg'
       WHEN 'hba1c' THEN unit IN ('percent', 'mmol/mol')
       ELSE unit IN ('mmol/L', 'mg/dL')
     END)
   ) STRICT`,
  `INSERT INTO health_numbers_rebuild (${healthNumbersColumns}, date_set_on)
   SELECT ${healthNumbersColumns}, date_set_on FROM health_numbers`,
  'DROP TABLE health_numbers',
  'ALTER TABLE health_numbers_rebuild RENAME TO health_numbers',
  'CREATE INDEX health_numbers_type_day_live ON health_numbers (number_type, measured_on) WHERE deleted = 0',
  ...tombstoneContentStatements(importedReadingContent),
  // The mark first: it is only for a phone that has a position.
  `INSERT INTO sync_state (key, value)
   SELECT 'fullPull.health_numbers', '[]' FROM sync_state WHERE key = 'cursor.health_numbers'
   ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
  "DELETE FROM sync_state WHERE key = 'cursor.health_numbers'",
]

// Migration 28 (RF-286; architecture 5.3.4): whether a weight's date was certainly wrong. Weights that are here start without
// a yes; the next reading sets it where the date is still ahead (healthWeightRepository.ts).
export const weightDateStatements = (): string[] => [
  ...Object.keys(weightDateContent).flatMap((table) => [
    `ALTER TABLE ${table} ADD COLUMN date_was_wrong INTEGER NOT NULL DEFAULT 0 CHECK (date_was_wrong IN (0, 1))`,
    `DROP TRIGGER ${table}_tombstone_clear_update`,
    `DROP TRIGGER ${table}_tombstone_clear_insert`,
  ]),
  ...tombstoneContentStatements(weightDateContent),
]
