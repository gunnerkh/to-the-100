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
]
