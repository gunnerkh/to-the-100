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
]
