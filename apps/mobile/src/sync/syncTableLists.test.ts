import { localHealthTables, localTableClasses } from '@tothe100/platform-storage'
import { syncTables } from '@tothe100/platform-sync'
import { appPullTables, healthEraseSyncTables, localOnlyRecordTables } from './appSync'

// RF-20 guard (review sprint 5 Dec 2026, decision 68): every local table that holds the person's records either syncs
// (`appPullTables`) or is counted by the sign-out warning as never reaching the server (`localOnlyRecordTables`), never
// both and never neither. `localTableClasses` lists every local table (platform-storage's test fails for one without a
// class), so a new table fails here until it is placed.

/**
 * Local tables that hold no records of their own to sync, with the reason. Adding a table here needs a reviewer.
 * - `onboarding_state`: the onboarding answers in progress; the finished answers live in their own tables.
 * - `weekly_review_state`: when the review was last shown and dismissed, this phone only.
 * - `profile`: exempt for now (Hirao, RF-20 PR review). It will sync later under its own register row, which Kataoka
 *   adds; that change moves it to `appPullTables`. Until then the sign-out note (architecture 5.3.3) counts it with
 *   the settings the person sets once.
 */
const notRecordTables: ReadonlySet<string> = new Set(['onboarding_state', 'weekly_review_state', 'profile'])

const recordTables = Object.entries(localTableClasses)
  .filter(([, tableClass]) => tableClass !== 'syncInternal')
  .map(([table]) => table)
  .filter((table) => !notRecordTables.has(table))

const pulled: ReadonlySet<string> = new Set(appPullTables)
const localOnly: ReadonlySet<string> = new Set(localOnlyRecordTables)

describe('sync table lists (RF-20)', () => {
  it.each(recordTables)('%s is in exactly one of appPullTables and localOnlyRecordTables', (table) => {
    expect([pulled.has(table), localOnly.has(table)]).toContainEqual(true)
    expect(pulled.has(table) && localOnly.has(table)).toBe(false)
  })

  it('lists only real local tables', () => {
    const known = new Set(Object.keys(localTableClasses))
    expect([...appPullTables, ...localOnlyRecordTables, ...notRecordTables].filter((table) => !known.has(table))).toEqual([])
  })

  it('pulls nothing twice, and the exempt tables are in neither list', () => {
    expect(new Set(appPullTables).size).toBe(appPullTables.length)
    expect([...notRecordTables].filter((table) => pulled.has(table) || localOnly.has(table))).toEqual([])
  })

  it('erases every synced health table, derived from localTableClasses', () => {
    const synced = new Set<string>(syncTables)
    expect([...healthEraseSyncTables].sort()).toEqual(localHealthTables.filter((table) => synced.has(table)).sort())
    expect(healthEraseSyncTables.filter((table) => !pulled.has(table))).toEqual([])
  })

  it('health numbers sync, are pulled, are erased and are not counted as local only', () => {
    for (const table of ['health_numbers', 'health_number_settings'] as const) {
      expect(syncTables).toContain(table)
      expect(appPullTables).toContain(table)
      expect(healthEraseSyncTables).toContain(table)
      expect(localOnlyRecordTables).not.toContain(table)
    }
  })
})
