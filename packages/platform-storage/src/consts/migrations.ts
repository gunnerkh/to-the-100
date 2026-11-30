import type { Migration } from '../types'

export const migrations: readonly Migration[] = [
  {
    version: 1,
    name: 'create_profile',
    statements: [
      `CREATE TABLE profile (
        id TEXT PRIMARY KEY NOT NULL,
        birth_year INTEGER,
        sex TEXT CHECK (sex IN ('female', 'male', 'unspecified')),
        height_cm REAL,
        wheelchair INTEGER CHECK (wheelchair IN (0, 1)),
        typical_day TEXT,
        region TEXT,
        language TEXT,
        hide_weight INTEGER NOT NULL DEFAULT 0 CHECK (hide_weight IN (0, 1)),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
    ],
  },
  {
    version: 2,
    name: 'create_consents_and_onboarding_state',
    statements: [
      // One row per decision. Rows are never updated: a withdrawal is a new row, so the history is kept
      // (compliance 3.3: consent text versioned and stored with a timestamp).
      `CREATE TABLE consents (
        id TEXT PRIMARY KEY NOT NULL,
        purpose TEXT NOT NULL,
        version TEXT NOT NULL,
        granted INTEGER NOT NULL CHECK (granted IN (0, 1)),
        recorded_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
      'CREATE INDEX consents_purpose_recorded_at ON consents (purpose, recorded_at)',
      // Local only, never synced: the onboarding answers in progress, so Back and a restart keep them.
      `CREATE TABLE onboarding_state (
        id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
        current_step TEXT NOT NULL,
        answers TEXT NOT NULL,
        completed_at TEXT,
        updated_at TEXT NOT NULL
      ) STRICT`,
    ],
  },
  {
    version: 3,
    name: 'create_checkins',
    // One daily check-in record per local day, in the backend wire format (apps/backend README, "Check-in wire
    // format") so platform-sync can push it as it is. Every answer column is nullable: NULL means "not answered",
    // never "no". [], 0 and 0/false are real answers. JSON array columns hold chip IDs.
    statements: [
      `CREATE TABLE checkins (
        id TEXT PRIMARY KEY NOT NULL,
        day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        mood INTEGER CHECK (mood BETWEEN 1 AND 5),
        mood_tags TEXT CHECK (mood_tags IS NULL OR (json_valid(mood_tags) AND json_type(mood_tags) = 'array')),
        rested INTEGER CHECK (rested BETWEEN 1 AND 5),
        drinks INTEGER CHECK (drinks BETWEEN 0 AND 50),
        smoke_free INTEGER CHECK (smoke_free IN (0, 1)),
        good_groups TEXT CHECK (good_groups IS NULL OR (json_valid(good_groups) AND json_type(good_groups) = 'array')),
        limit_answer INTEGER CHECK (limit_answer IN (0, 1)),
        limit_groups TEXT CHECK (
          limit_groups IS NULL OR (limit_answer = 1 AND json_valid(limit_groups) AND json_type(limit_groups) = 'array')
        ),
        extras TEXT CHECK (extras IS NULL OR (json_valid(extras) AND json_type(extras) = 'array')),
        -- Local only, not in the wire format: the confirmed night ending on this day (card A) and when Done was tapped.
        sleep_start TEXT,
        sleep_end TEXT,
        done_at TEXT,
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
      // One live row per day; deleted rows stay as tombstones for sync (delete wins, PR #30).
      'CREATE UNIQUE INDEX checkins_day_live ON checkins (day) WHERE deleted = 0',
    ],
  },
  {
    version: 4,
    name: 'create_sync_outbox_and_state',
    statements: [
      // Local changes waiting to be pushed (platform-sync Outbox contract): one row per record, the record as
      // it should be on the server (wire fields only, camelCase JSON). `sequence` grows on every enqueue.
      `CREATE TABLE sync_outbox (
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation TEXT NOT NULL CHECK (operation IN ('insert', 'update')),
        record TEXT NOT NULL CHECK (json_valid(record)),
        sequence INTEGER NOT NULL UNIQUE,
        rejections INTEGER NOT NULL DEFAULT 0 CHECK (rejections >= 0),
        parked INTEGER NOT NULL DEFAULT 0 CHECK (parked IN (0, 1)),
        PRIMARY KEY (table_name, record_id)
      ) STRICT`,
      // Pull cursors, full re-pull state, the device id and the outbox sequence. Never synced.
      `CREATE TABLE sync_state (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      ) STRICT`,
      // Check-ins saved before sync existed were never pushed: queue them as inserts. Same fields as
      // toCheckInSyncRecord in checkInRepository.ts.
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'checkins', id, 'insert', json_object(
           'id', id, 'updatedAt', updated_at, 'deleted', json('false'), 'deviceId', device_id, 'day', day,
           'mood', mood, 'moodTags', json(mood_tags), 'rested', rested, 'drinks', drinks,
           'smokeFree', CASE smoke_free WHEN 1 THEN json('true') WHEN 0 THEN json('false') END,
           'goodGroups', json(good_groups),
           'limitAnswer', CASE limit_answer WHEN 1 THEN json('true') WHEN 0 THEN json('false') END,
           'limitGroups', json(limit_groups), 'extras', json(extras)),
         ROW_NUMBER() OVER (ORDER BY updated_at, id)
       FROM checkins WHERE deleted = 0`,
      `INSERT INTO sync_state (key, value) SELECT 'outbox.sequence', CAST(COUNT(*) AS TEXT) FROM sync_outbox`,
    ],
  },
  {
    version: 5,
    name: 'create_food_days',
    // AI meal results the user confirmed with "Looks right" (snap-confirm 14: `checkins` holds the user's answers,
    // `food_days` the AI results; scoring prefers the check-in answer). One record per local day: each confirmed log
    // adds its groups (union) and its grams of alcohol. The photo, audio and transcript are never stored (rule 7).
    // `good_groups`, `limit_groups` and `source` follow the backend `food_days` table. `alcohol_grams` and `log_count`
    // are local only for now (the Drinks card's "From your logs" line); Hirao and Gunduz decide whether they sync.
    statements: [
      `CREATE TABLE food_days (
        id TEXT PRIMARY KEY NOT NULL,
        day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        good_groups TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(good_groups) AND json_type(good_groups) = 'array'),
        limit_groups TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(limit_groups) AND json_type(limit_groups) = 'array'),
        source TEXT NOT NULL CHECK (source IN ('tap', 'photo', 'voice')),
        alcohol_grams REAL NOT NULL DEFAULT 0 CHECK (alcohol_grams >= 0 AND alcohol_grams <= 2000),
        log_count INTEGER NOT NULL DEFAULT 0 CHECK (log_count >= 0),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
      'CREATE UNIQUE INDEX food_days_day_live ON food_days (day) WHERE deleted = 0',
    ],
  },
]
