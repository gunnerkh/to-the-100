import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { focusWeekMaxDays } from './scoringConfig'

// RF-71 (Hirao H-08): the phone's one focus week maximum must match the server's. The server keeps it in SQL, so this
// reads the backend migrations (no database needed). Migrations apply in file-name order; the last one that sets a
// value is the one the server runs.

const migrationsDir = fileURLToPath(new URL('../../../../apps/backend/supabase/migrations/', import.meta.url))

const migrations = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => ({ name, sql: readFileSync(`${migrationsDir}${name}`, 'utf8') }))

/** The last migration's capture of `pattern`, as a number, with the migration's name. */
const lastServerValue = (pattern: RegExp): { name: string; value: number } | null =>
  migrations.reduce<{ name: string; value: number } | null>((found, { name, sql }) => {
    const matches = [...sql.matchAll(pattern)]
    const last = matches.at(-1)
    return last ? { name, value: Number(last[1]) } : found
  }, null)

// The function's header, then its body up to the first `$$` (never past it into another body).
const definesFunction = /function\s+public\.focus_week_max_days\s*\(\s*\)\s+returns/i
const plainBody = new RegExp(
  String.raw`function\s+public\.focus_week_max_days\s*\(\s*\)\s+returns\s+integer[^$]*?` +
    String.raw`as\s+\$\$\s*select\s+(\d+)\s*;?\s*\$\$`,
  'gi',
)

describe('focusWeekMaxDays matches the server (RF-71)', () => {
  it('is the value public.focus_week_max_days() returns', () => {
    const definitions = migrations.filter(({ sql }) => definesFunction.test(sql))
    expect(definitions.length, 'no migration defines public.focus_week_max_days()').toBeGreaterThan(0)

    const server = lastServerValue(plainBody)
    // Every migration that defines the function must still be readable here; a new body shape needs this test
    // updated.
    expect(server?.name, 'the latest definition of focus_week_max_days() is not a plain `select N;`').toBe(
      definitions.at(-1)?.name,
    )
    expect(server?.value).toBe(focusWeekMaxDays)
  })
})
