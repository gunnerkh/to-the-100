import type { Migration } from '../types'
import {
  alcoholQuestionsStatements,
  drinksFromLogStatements,
  foodDayMarkStatements,
  healthDailyStatements,
  healthNumbersSavedAtStatements,
  healthNumbersStatements,
  importedReadingStatements,
  migration10Statements,
  migration11Statements,
  migration13Statements,
  migration9Statements,
  readingDateSetStatements,
  scoreSnapshotsStatements,
  setupAnswersStatements,
  sleepClearedStatements,
  sleepTimesStatements,
  weightDateStatements,
} from './tombstoneContent'
import { randomUuidSql, uuidGlob } from './uuid'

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
    // stay local only (the Drinks card's "From your logs" line; apps/backend README, "Food days over sync").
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
  {
    version: 6,
    name: 'create_weekly_review',
    // The weekly review (docs/design/weekly-review.md, Build notes; architecture 5.3.4). Columns follow the backend
    // tables `weekly_answers`, `periodic_answers` and `focus`. Every answer column is nullable: NULL means "not
    // answered or not shown", never "no"; 0 is a real answer.
    statements: [
      // One live row per review week (`week_start` = review day − 6). Created at the first saved answer, or empty
      // with only `completed_at` when a review is saved with nothing answered (H6). `completed_at` is set once by
      // "Save my week" and never cleared (H5).
      `CREATE TABLE weekly_answers (
        id TEXT PRIMARY KEY NOT NULL,
        week_start TEXT NOT NULL CHECK (week_start GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        social_days INTEGER CHECK (social_days BETWEEN 0 AND 7),
        call_share REAL CHECK (call_share BETWEEN 0 AND 1),
        strength_days INTEGER CHECK (strength_days BETWEEN 0 AND 7),
        sitting_hours REAL CHECK (sitting_hours BETWEEN 0 AND 24),
        tv_hours REAL CHECK (tv_hours BETWEEN 0 AND 24),
        cigarettes INTEGER CHECK (cigarettes BETWEEN 0 AND 1000),
        completed_at TEXT,
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
      'CREATE UNIQUE INDEX weekly_answers_week_live ON weekly_answers (week_start) WHERE deleted = 0',
      // WHO-5, purpose, close people, groups, waist and typed weight (H4). Stored only when complete: WHO-5 and
      // purpose drafts stay in weekly_review_state. `item_answers` is a JSON array of the item answers.
      `CREATE TABLE periodic_answers (
        id TEXT PRIMARY KEY NOT NULL,
        answer_type TEXT NOT NULL CHECK (answer_type IN ('who5', 'purpose', 'close_people', 'groups', 'waist', 'weight')),
        answered_on TEXT NOT NULL CHECK (answered_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        value REAL NOT NULL CHECK (value >= 0),
        item_answers TEXT CHECK (
          item_answers IS NULL OR (json_valid(item_answers) AND json_type(item_answers) = 'array' AND json_array_length(item_answers) <= 10)
        ),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT,
        CHECK (answer_type <> 'weight' OR value BETWEEN 20 AND 400)
      ) STRICT`,
      'CREATE INDEX periodic_answers_type_day ON periodic_answers (answer_type, answered_on)',
      // One live focus per focus week (`week_start` = review day + 1). `action` is the focus library id, never
      // translated text. A focus week can be 4-10 days after a review-day change, so progress_days goes to 10 (H8).
      `CREATE TABLE focus (
        id TEXT PRIMARY KEY NOT NULL,
        week_start TEXT NOT NULL CHECK (week_start GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
        pillar TEXT NOT NULL CHECK (pillar IN (
          'activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep',
          'familyFriends', 'alcohol', 'body', 'mood', 'purpose'
        )),
        action TEXT NOT NULL CHECK (length(action) BETWEEN 1 AND 64),
        progress_days INTEGER NOT NULL DEFAULT 0 CHECK (progress_days BETWEEN 0 AND 10),
        dismissed_pillars TEXT NOT NULL DEFAULT '[]' CHECK (
          json_valid(dismissed_pillars) AND json_type(dismissed_pillars) = 'array' AND json_array_length(dismissed_pillars) <= 11
        ),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
      'CREATE UNIQUE INDEX focus_week_live ON focus (week_start) WHERE deleted = 0',
      // Local only, never synced (Build notes, gap 2): drafts, "WHO-5 skipped this month", "quit offer hidden until",
      // "teaser shown this month", the skipped-week card offered today. Values are the app's own JSON.
      `CREATE TABLE weekly_review_state (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT`,
    ],
  },
  {
    version: 7,
    name: 'queue_unsynced_rows_and_checkin_done_at',
    // One-time local backfill (founder approval 30 Nov 2026). Idempotent: every insert skips a record that already
    // has an outbox entry, so nothing is queued twice; running it again (it never runs twice: user_version) would add
    // nothing new. Sequences continue after the current outbox.sequence.
    //
    // 1. Weekly answers, periodic answers and focus saved before PR #72 were never queued. A live row with no outbox
    //    entry whose updated_at is a phone time (ends in "Z") never reached the server (the server's copy, written
    //    after every push and pull, carries "+00:00"): queue it as an insert.
    // 2. A row saved before #72 and edited after it was queued as an update, which the server would drop (it has no
    //    such row) and the phone would then tombstone. For a table this phone never pulled, waiting updates become
    //    inserts; the server applies an insert of an id the user already has as an update, so this is safe.
    // 3. Consent decisions saved before PR #73 were never queued: queue every live decision with no outbox entry
    //    except AI logging (which only exists since #73, queued at save), oldest first, health data before others of
    //    the same time. Purposes the server takes without an item only. Re-queueing one the server already has is
    //    harmless: an insert into an append-only table returns the stored row.
    // 4. Decision 44: an AI-logging grant made without a granted health-data consent at that time is never synced:
    //    its waiting outbox entry is removed (the row stays as history and never counts, aiLoggingConsentIn).
    // 5. checkins.done_at syncs (architecture 5.3.4 decision 9): waiting check-in entries get doneAt; a done day with
    //    no waiting entry is queued (insert if it never reached the server, update otherwise).
    statements: [
      // 1. Weekly review rows saved before #72.
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'weekly_answers', id, 'insert', json_object(
           'id', id, 'updatedAt', updated_at, 'deleted', json('false'), 'deviceId', device_id, 'weekStart', week_start,
           'socialDays', social_days, 'callShare', call_share, 'strengthDays', strength_days,
           'sittingHours', sitting_hours, 'tvHours', tv_hours, 'cigarettes', cigarettes, 'completedAt', completed_at),
         (SELECT max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                     coalesce((SELECT max(sequence) FROM sync_outbox), 0)))
           + ROW_NUMBER() OVER (ORDER BY updated_at, id)
       FROM weekly_answers w
       WHERE deleted = 0 AND updated_at LIKE '%Z'
         AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.table_name = 'weekly_answers' AND o.record_id = w.id)`,
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'periodic_answers', id, 'insert', json_object(
           'id', id, 'updatedAt', updated_at, 'deleted', json('false'), 'deviceId', device_id,
           'answerType', answer_type, 'answeredOn', answered_on, 'value', value, 'itemAnswers', json(item_answers)),
         (SELECT max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                     coalesce((SELECT max(sequence) FROM sync_outbox), 0)))
           + ROW_NUMBER() OVER (ORDER BY updated_at, id)
       FROM periodic_answers p
       WHERE deleted = 0 AND updated_at LIKE '%Z'
         AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.table_name = 'periodic_answers' AND o.record_id = p.id)`,
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'focus', id, 'insert', json_object(
           'id', id, 'updatedAt', updated_at, 'deleted', json('false'), 'deviceId', device_id, 'weekStart', week_start,
           'pillar', pillar, 'action', action, 'progressDays', progress_days, 'dismissedPillars', json(dismissed_pillars)),
         (SELECT max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                     coalesce((SELECT max(sequence) FROM sync_outbox), 0)))
           + ROW_NUMBER() OVER (ORDER BY updated_at, id)
       FROM focus f
       WHERE deleted = 0 AND updated_at LIKE '%Z'
         AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.table_name = 'focus' AND o.record_id = f.id)`,
      // 2. Waiting updates of tables never pulled on this phone.
      `UPDATE sync_outbox SET operation = 'insert'
       WHERE operation = 'update' AND table_name IN ('weekly_answers', 'periodic_answers', 'focus')
         AND NOT EXISTS (SELECT 1 FROM sync_state s WHERE s.key = 'cursor.' || sync_outbox.table_name)`,
      // 4. AI-logging grants without a health-data grant at the time: never synced.
      `DELETE FROM sync_outbox
       WHERE table_name = 'consents' AND record_id IN (
         SELECT a.id FROM consents a
         WHERE a.purpose = 'aiLogging' AND a.granted = 1
           AND coalesce((SELECT h.granted FROM consents h
                         WHERE h.purpose = 'healthProcessing' AND h.deleted = 0 AND h.recorded_at <= a.recorded_at
                         ORDER BY h.recorded_at DESC, h.rowid DESC LIMIT 1), 0) = 0)`,
      // 3. Consent decisions saved before #73.
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'consents', id, 'insert', json_object(
           'id', id, 'updatedAt', recorded_at, 'deleted', json('false'), 'deviceId', device_id, 'purpose', server_purpose,
           'item', NULL, 'consentVersion', version, 'granted', CASE granted WHEN 1 THEN json('true') ELSE json('false') END,
           'decidedAt', recorded_at),
         (SELECT max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                     coalesce((SELECT max(sequence) FROM sync_outbox), 0)))
           + ROW_NUMBER() OVER (ORDER BY recorded_at, CASE purpose WHEN 'healthProcessing' THEN 0 ELSE 1 END, rowid)
       FROM (
         SELECT c.*, c.rowid AS rowid, CASE c.purpose
             WHEN 'account' THEN 'account'
             WHEN 'healthProcessing' THEN 'health_processing'
             WHEN 'healthRead' THEN 'health_read'
             WHEN 'productImprovement' THEN 'product_improvement'
             WHEN 'marketing' THEN 'marketing'
           END AS server_purpose
         FROM consents c
         WHERE c.deleted = 0 AND c.purpose <> 'aiLogging'
           AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.table_name = 'consents' AND o.record_id = c.id)
       )
       WHERE server_purpose IS NOT NULL`,
      // 5. Check-in Done times: waiting entries carry them, done days without a waiting entry are queued.
      `UPDATE sync_outbox
       SET record = json_set(record, '$.doneAt', (SELECT c.done_at FROM checkins c WHERE c.id = sync_outbox.record_id))
       WHERE table_name = 'checkins'`,
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'checkins', id, CASE WHEN updated_at LIKE '%Z' THEN 'insert' ELSE 'update' END, json_object(
           'id', id, 'updatedAt', updated_at, 'deleted', json('false'), 'deviceId', device_id, 'day', day,
           'mood', mood, 'moodTags', json(mood_tags), 'rested', rested, 'drinks', drinks,
           'smokeFree', CASE smoke_free WHEN 1 THEN json('true') WHEN 0 THEN json('false') END,
           'goodGroups', json(good_groups),
           'limitAnswer', CASE limit_answer WHEN 1 THEN json('true') WHEN 0 THEN json('false') END,
           'limitGroups', json(limit_groups), 'extras', json(extras), 'doneAt', done_at),
         (SELECT max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                     coalesce((SELECT max(sequence) FROM sync_outbox), 0)))
           + ROW_NUMBER() OVER (ORDER BY updated_at, id)
       FROM checkins k
       WHERE deleted = 0 AND done_at IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.table_name = 'checkins' AND o.record_id = k.id)`,
      // The next enqueue continues after the last sequence used.
      `INSERT INTO sync_state (key, value)
       SELECT 'outbox.sequence', CAST(max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                                         coalesce((SELECT max(sequence) FROM sync_outbox), 0)) AS TEXT)
       WHERE true
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    ],
  },
  {
    version: 8,
    name: 'create_user_settings',
    // The consent market (architecture 13.4, C3): the same columns as the server's public.user_settings and nothing
    // else (Dr. Fatima, 1 Dec 2026: the row syncs without the health consent, so nothing health-related goes in it).
    // One live row. Kept by "Delete my health information" (class `setting`).
    //
    // Backfill, once: an install that already has a health-data decision gets the market of that decision's version
    // suffix ("0.1-eu" -> eu, "2026-11-29-default" -> ww), queued as an insert so the server learns it.
    statements: [
      `CREATE TABLE user_settings (
        id TEXT PRIMARY KEY NOT NULL,
        consent_market TEXT NOT NULL CHECK (consent_market IN ('eu', 'uk', 'us', 'jp', 'az', 'ww')),
        updated_at TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
        device_id TEXT
      ) STRICT`,
      'CREATE UNIQUE INDEX user_settings_one_live ON user_settings (deleted) WHERE deleted = 0',
      `INSERT INTO user_settings (id, consent_market, updated_at, device_id)
       SELECT substr(h, 1, 8) || '-' || substr(h, 9, 4) || '-4' || substr(h, 14, 3) || '-'
           || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(h, 18, 3) || '-' || substr(h, 21, 12),
         market, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), device_id
       FROM (
         SELECT lower(hex(randomblob(16))) AS h, device_id, CASE
             WHEN version LIKE '%-default' THEN 'ww'
             WHEN version LIKE '%-eu' THEN 'eu'
             WHEN version LIKE '%-uk' THEN 'uk'
             WHEN version LIKE '%-us' THEN 'us'
             WHEN version LIKE '%-jp' THEN 'jp'
             WHEN version LIKE '%-az' THEN 'az'
             WHEN version LIKE '%-ww' THEN 'ww'
           END AS market
         FROM consents
         WHERE purpose = 'healthProcessing' AND deleted = 0
         ORDER BY recorded_at DESC, rowid DESC
         LIMIT 1
       )
       WHERE market IS NOT NULL`,
      `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence)
       SELECT 'user_settings', id, 'insert', json_object(
           'id', id, 'updatedAt', updated_at, 'deleted', json('false'), 'deviceId', device_id, 'consentMarket', consent_market),
         max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
             coalesce((SELECT max(sequence) FROM sync_outbox), 0)) + 1
       FROM user_settings`,
      `INSERT INTO sync_state (key, value)
       SELECT 'outbox.sequence', CAST(max(coalesce((SELECT CAST(value AS INTEGER) FROM sync_state WHERE key = 'outbox.sequence'), 0),
                                         coalesce((SELECT max(sequence) FROM sync_outbox), 0)) AS TEXT)
       WHERE true
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    ],
  },
  {
    version: 9,
    name: 'clear_tombstone_content',
    // Dr. Fatima, Export privacy check R2: a deleted row keeps only id, its natural key, deleted, updated_at and
    // device_id. Triggers empty the content whenever a row is or becomes a tombstone (every path, including tombstones
    // pulled from the server), and existing tombstones are emptied once here. Nothing is queued: the server ignores
    // updates to rows it already holds as deleted, so its copies need their own migration (see consts/tombstoneContent).
    statements: migration9Statements(),
  },
  {
    version: 10,
    name: 'tombstone_content_nullable',
    // Architecture 5.3.5 step 2, after the server's 20261214100000_tombstone_content: food_days.source,
    // periodic_answers.answer_type, answered_on and value, and focus.pillar and action may be NULL on a tombstone (and
    // only there: CHECK (deleted = 1 OR <column> IS NOT NULL)). The three tables are rebuilt (SQLite cannot drop NOT
    // NULL) with their indexes and migration 9's triggers, which now empty those columns too; stored tombstones are
    // emptied. Nothing is queued: the server emptied its own copies. An install still on migration 9 cannot store a
    // pulled tombstone with null in those columns, so dev phones update or reinstall.
    statements: migration10Statements(),
  },
  {
    version: 11,
    name: 'create_tobacco',
    // Architecture 6.3: the tobacco answer and the quit plan in one row (status, quit date, products, smoking at home,
    // answered on, stopped ago), the local copy of the server's `public.tobacco`. Health data (class `health`): the
    // health erase deletes it, the export has its live row. Nothing is queued here: sync came later (migration 12). The
    // app copies the onboarding answer into it once (hooks/useQuitPlan.ts).
    statements: migration11Statements(),
  },
  {
    version: 12,
    name: 'mark_tobacco_copy',
    // The tobacco row syncs (architecture 6.3; the server's `answered_on` and `stopped_ago`, #165). The live row stored
    // before sync is NOT queued: like a new onboarding copy, it is marked as untouched (`tobacco.copyPending`,
    // tobaccoRepository.ts) and the first complete pull of `tobacco` decides (Hirao, #167 review): a server row wins and
    // the local row is dropped; no server row, and it is queued as an insert. Rows from #166 exist only on dev phones,
    // so a dev phone may lose a local plan to a server row (accepted). Nothing is queued here.
    statements: [
      `INSERT INTO sync_state (key, value)
       SELECT 'tobacco.copyPending', id FROM tobacco WHERE deleted = 0 LIMIT 1
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    ],
  },
  {
    version: 13,
    name: 'create_focus_days',
    // Architecture 5.3.6 (H9): the counted focus days, one row per day (never a count), and `focus.counts_from`, the
    // local copies of the server's 20261216100000_focus_days. focus_days is health data (class `health`): the health
    // erase deletes it, the export has its live rows, every wipe deletes it with the database. Nothing is queued.
    statements: migration13Statements(),
  },
  {
    version: 14,
    name: 'create_health_numbers',
    // Architecture 5.3.7 (F7): the local copies of the server's health_numbers and health_number_settings
    // (20261217100000). Health data (class `health`): the health erase deletes both, the export has their live rows,
    // every wipe deletes them with the database. No photo or file column (decision 67). Nothing is queued.
    statements: healthNumbersStatements(),
  },
  {
    version: 15,
    name: 'profile_sync',
    // RF-89: the profile syncs (backend `profile`, edit mode, one live row per user; #249). The server's id is a uuid,
    // so the old fixed id `local-profile` (or any id that is not a uuid) gets a random one; no other table points at
    // the profile. The live row stored before sync is NOT queued: like a new onboarding copy it is marked as untouched
    // (`profile.copyPending`, profileRepository.ts) and the first complete pull of `profile` decides: a server row
    // wins and the local row is dropped; no server row, and it is queued as an insert. Nothing is queued here.
    // Rollback: none needed on the phone; an older build reads the row by `deleted = 0`, never by its id.
    statements: [
      `UPDATE profile SET id = ${randomUuidSql} WHERE id NOT GLOB '${uuidGlob}'`,
      `INSERT INTO sync_state (key, value)
       SELECT 'profile.copyPending', id FROM profile WHERE deleted = 0 LIMIT 1
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    ],
  },
  {
    version: 16,
    name: 'create_score_snapshots',
    // RF-23 (docs/architecture/rf-23-score-snapshots-plan.md): the local copy of the server's score_snapshots, the daily
    // score for the Home trend, What changed and Past weekly reviews. Health data (class `health`): the health erase
    // deletes it, the export has its live rows, every wipe deletes it with the database. Nothing is queued (the table is
    // new; the writer comes with RF-23 PR C). Rollback: none on the phone (migrations only move forward); an older build
    // refuses to open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: scoreSnapshotsStatements(),
  },
  {
    version: 17,
    name: 'health_numbers_saved_at_live',
    // RF-72: a live reading needs its save time (the export's "date saved", ruling 6), as on the server
    // (20261231100000). health_numbers is rebuilt with CHECK (deleted = 1 OR saved_at IS NOT NULL); a live row without
    // one gets its updated_at (the server backfills the same way). Nothing is queued. Rollback: none on the phone
    // (migrations only move forward); an older build refuses to open the newer
    // database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: healthNumbersSavedAtStatements(),
  },
  {
    version: 18,
    name: 'consents_language',
    // RF-127 (architecture 13.4, C4): the language of the screen a health-data decision was made on, as on the server
    // (20261208100000). Rows stored before this keep null: a missing language is never guessed (Dr. Fatima, 22 Dec 2026),
    // and the server only needs one from major 1. Nothing is queued. Rollback: none on the phone (migrations only move
    // forward); an older build refuses to open the newer
    // database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: ["ALTER TABLE consents ADD COLUMN language TEXT CHECK (language IN ('en', 'az', 'ja'))"],
  },
  {
    version: 19,
    name: 'food_days_other_phone',
    // RF-157 (Dr. Fatima, 23 Dec 2026): a yes/no mark on a day on which another phone logged food or drink. The grams of
    // alcohol never leave a phone, so the alcohol safety rule can't trust such a day. Health data like the rest of the
    // row: the health erase deletes it, the export has it, and it never syncs. Rows stored before this are all marked.
    // Nothing is queued. Rollback: none on the phone (migrations only move forward); an older build refuses to open the
    // newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: foodDayMarkStatements(),
  },
  {
    version: 20,
    name: 'create_setup_answers_and_review_days',
    // RF-210 part A (docs/architecture/rf210-answers-sync.md section 3): the local copies of the server's setup_answers
    // (the alcohol answer and the main focus) and review_days (20270106100000). setup_answers is health data: the health
    // erase deletes it. review_days is a setting: the erase keeps it. The export has both, every wipe deletes both with
    // the database. Nothing is queued or moved here: the answers stay in onboarding_state until the first complete pull
    // with a valid health agreement (setupAnswersRepository.ts). Rollback: none on the phone (migrations only move
    // forward); an older build refuses to open the newer database and keeps it (`databaseNewerThanApp`).
    statements: setupAnswersStatements(),
  },
  {
    version: 21,
    name: 'checkins_sleep_times_sync',
    // RF-210 part S (docs/architecture/rf210-answers-sync.md section 5): the confirmed sleep times sync, after the server's
    // 20270108200000. `sleep_sync` says what the account knows of them. Check-ins are downloaded again once; times
    // confirmed before this are sent then, where the account has none. Health data like the rest of the row: the health
    // erase deletes it. Nothing is queued here. Rollback: none on the phone (migrations only move forward); an older build
    // refuses to open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: sleepTimesStatements(),
  },
  {
    version: 22,
    name: 'outbox_original_stamp',
    // Architecture 5.3.12: a row sent again after the server was restored from a backup carries the `updated_at` the server
    // gave it before (serverRestore.ts). Null for every other entry, so for all that wait now. Never synced as a field of
    // the record, never exported. `checkins.sleep_cleared`: the person removed the times this night had, so the server doesn't
    // fill it from an older row. Null for all nights stored now: nobody knows which were cleared. Health data like the rest
    // of the row: the health erase deletes it. Never exported. Rollback: none on the phone (migrations only move forward); an
    // older build refuses to open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: ['ALTER TABLE sync_outbox ADD COLUMN original_stamp TEXT', ...sleepClearedStatements()],
  },
  {
    version: 23,
    name: 'consents_order',
    // RF-226 (architecture 5.3.13): what the server needs to place a decision between those of another phone, and its mark
    // when it can't tell which came first. Rows stored before this keep null, which the server treats as before; nothing
    // is guessed and nothing is queued. Rollback: none on the phone (migrations only move forward); an older build refuses to
    // open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: ['phone_decided_at', 'made_after', 'order_unknown_with'].map((column) => `ALTER TABLE consents ADD COLUMN ${column} TEXT`),
  },
  {
    version: 24,
    name: 'create_health_daily',
    // The latest weight from Apple Health or Health Connect (architecture 5.3.4, H4; Dr. Fatima, 27 Dec 2026, section 5): the
    // local copy of the server's health_daily, its weight columns only. Health data: the health erase deletes it, the
    // export has the days with a weight, every wipe deletes it with the database. Starts empty, nothing is queued.
    // Rollback: none on the phone (migrations only move forward); an older build refuses to open the newer database and
    // keeps it (`databaseNewerThanApp`), as for every migration.
    statements: healthDailyStatements(),
  },
  {
    version: 25,
    name: 'health_numbers_date_set_on',
    // RF-238 (architecture 5.3.7): the check-in day in which a reading got its date, after the server's 20270115100000.
    // Readings stored before this keep none: it can't be worked out later, and `readingDayFor` then goes by the times.
    // Health data like the rest of the row: the health erase deletes it, the export has it. Readings are downloaded once
    // more. Nothing is queued here. Rollback: none on the phone (migrations only move forward); an older build refuses to
    // open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: readingDateSetStatements(),
  },
  {
    version: 26,
    name: 'setup_answers_alcohol_questions',
    // 2f (docs/design/alcohol-questions.md): setup_answers takes our three alcohol questions, after the server's
    // 20270117100000. Every row and everything that waits to be sent stays as it is, and nothing is queued: answers
    // that still wait in onboarding_state go up with the one-time copy (setupAnswersRepository.ts). The setup answers are
    // downloaded once more, completely. Health data like the rest of the table: the health erase deletes them, the export
    // has them. Rollback: none on the phone (migrations only move forward); an older build refuses to open the newer
    // database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: alcoholQuestionsStatements(),
  },
  {
    version: 27,
    name: 'health_numbers_from_health',
    // 2b (architecture 5.3.7, "the storage rule"): blood pressure from the health app, after the server's 20270118100000. Its
    // numbers stay in two columns that never sync; a tombstone may keep the time of a reading deleted in our app. Every row and
    // everything that waits to be sent stays as it is, and nothing is queued. Readings are downloaded once more, completely.
    // Health data like the rest of the table: the health erase deletes it all, the export has live rows with their numbers.
    // Rollback: none on the phone (migrations only move forward); an older build refuses to open the newer database and
    // keeps it (`databaseNewerThanApp`), as for every migration.
    statements: importedReadingStatements(),
  },
  {
    version: 28,
    name: 'weight_date_was_wrong',
    // RF-286 (architecture 5.3.4): a weight from the health app and a typed one keep whether their date was certainly wrong,
    // after the server's 20270131100000. Yes or no only. Every row and everything that waits to be sent stays as it is, and
    // nothing is queued. Health data like the rest of both tables: the health erase deletes it, the export has it with the
    // weight. Rollback: none on the phone (migrations only move forward); an older build refuses to open the newer database
    // and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: weightDateStatements(),
  },
  {
    version: 29,
    name: 'create_recorded_strength_days',
    // 2a (Dr. Fatima's ruling of 2 January 2027, section 2; recordedStrengthDaysRepository.ts): whether a finished day had
    // recorded strength, yes or no. Worked out from the health app, so no time and no source, not even when it was saved. Only
    // on this phone: no id, no tombstones, nothing is queued. Health data: the health erase deletes it, the export has it.
    // Rollback: none on the phone (migrations only move forward); an older build refuses to open the newer database and
    // keeps it (`databaseNewerThanApp`), as for every migration.
    statements: [
      `CREATE TABLE recorded_strength_days (
        day TEXT PRIMARY KEY NOT NULL,
        has_strength INTEGER NOT NULL CHECK (has_strength IN (0, 1))
      ) STRICT`,
    ],
  },
  {
    version: 30,
    name: 'checkins_drinks_from_log',
    // RF-212 (scoring spec 6.8): a confirmed log filled in this day's number of drinks, and the person hasn't answered since. Yes
    // or empty, no amount and no time. It syncs and is exported since migration 32 (RF-312). Every row and everything
    // that waits to be sent stays as it is, and a number from before counts as the person's own. Health data like the rest of
    // the row: the health erase deletes it, a tombstone is empty. Rollback: none on the phone (migrations only move forward);
    // an older build refuses to open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: drinksFromLogStatements(),
  },
  {
    version: 31,
    name: 'delete_removed_setup_answers',
    // RF-307 (founder, 2 Jan 2027; Dr. Fatima, same day): setup no longer asks how many days a week someone eats vegetables, or
    // whether they know their blood pressure, because nothing used the answers. The ones already saved go, also while health
    // information is off. Every other answer, its time and everything that waits to be sent stays as it is, and nothing is
    // queued: they were only on this phone. Damaged answers can't be changed: the app reads them as none, and its next save
    // replaces them. Rollback: none on the phone (migrations only move forward); an older build refuses
    // to open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: [
      "UPDATE onboarding_state SET answers = json_remove(answers, '$.baseline.vegDays', '$.baseline.bloodPressure') WHERE json_valid(answers)",
    ],
  },
  {
    version: 32,
    name: 'outbox_changes_after_restore',
    // RF-312 part 3 (architecture 5.3.4), after the server's 20270201100000. `server_stamp`: the server's time of the row that a
    // waiting change was made on. `changes_after`: after a restore of the server, the changes that go once the whole row has
    // gone under that time. Both are only for sync, in the outbox, so no export has them and each delete takes them along. The
    // mark of a log now syncs: the check-ins are downloaded once more, because the older app left it out. That
    // download is marked as a complete one, as in `readingDateSetStatements`: the app does the same after an update, but it
    // skips a table without a position, and a local build without a commit isn't seen as an update. Everything that waits
    // stays. A waiting number of drinks gets its mark next to it. Nobody knows which number was shown before. With a mark it says
    // "none" (-1), because the server keeps no mark without one; without a mark it stays empty, as from an older app. Rollback: none on the phone (migrations only move forward); an older build refuses
    // to open the newer database and keeps it (`databaseNewerThanApp`), as for every migration.
    statements: [
      'ALTER TABLE sync_outbox ADD COLUMN server_stamp TEXT',
      'ALTER TABLE sync_outbox ADD COLUMN changes_after TEXT',
      `UPDATE sync_outbox SET record = json_set(record, '$.drinksSeen',
         (SELECT -1 FROM checkins WHERE checkins.id = sync_outbox.record_id AND drinks_from_log = 1), '$.drinksFromLog', json(
         CASE WHEN EXISTS (SELECT 1 FROM checkins WHERE checkins.id = sync_outbox.record_id AND drinks_from_log = 1) THEN 'true' ELSE 'null' END))
       WHERE table_name = 'checkins' AND json_type(record, '$.drinks') IS NOT NULL`,
      `INSERT INTO sync_state (key, value)
       SELECT 'fullPull.checkins', '[]' FROM sync_state WHERE key = 'cursor.checkins'
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      "DELETE FROM sync_state WHERE key = 'cursor.checkins'",
    ],
  },
]
