import { exportedLocalTables, localHealthTables, localTableClasses } from '@tothe100/platform-storage'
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
 * - `recorded_strength_days`: worked out from this phone's health app, never an answer, and never sent (Dr. Fatima, 2 Jan
 *   2027). The sign-out warning is about answers that would be lost.
 * The profile was exempt here until it synced (RF-89); it is now in `appPullTables`.
 */
const notRecordTables: ReadonlySet<string> = new Set(['onboarding_state', 'weekly_review_state', 'recorded_strength_days'])

/**
 * T-RS5 (RF-23): server sync tables the phone has no local copy of, with the reason. Every name in platform-sync's
 * `syncTables` is pulled or listed here, so a table the server syncs can't be left without a phone copy unnoticed (as
 * `score_snapshots` was). Adding a table here needs a reviewer, like `notRecordTables`.
 */
const serverOnlyTables: Readonly<Record<string, string>> = {
  activities: 'F6: not on the phone yet',
  extras: 'F6: not on the phone yet',
  events: 'write-only product events: pushed, never pulled',
}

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

  it('places every server sync table: pulled, or server only with a reason, never both (T-RS5)', () => {
    const serverOnly = new Set(Object.keys(serverOnlyTables))
    expect(syncTables.filter((table) => !pulled.has(table) && !serverOnly.has(table))).toEqual([])
    expect(syncTables.filter((table) => pulled.has(table) && serverOnly.has(table))).toEqual([])
    expect([...serverOnly].filter((table) => !(syncTables as readonly string[]).includes(table))).toEqual([])
    expect([...serverOnly].filter((table) => table in localTableClasses)).toEqual([])
    expect(Object.values(serverOnlyTables).every((reason) => reason.length > 0)).toBe(true)
  })

  it('exports every pulled table (T-RS5)', () => {
    expect(appPullTables.filter((table) => !exportedLocalTables.includes(table))).toEqual([])
  })

  it('score snapshots sync, are pulled, are erased, are exported and are not counted as local only (RF-23)', () => {
    expect(syncTables).toContain('score_snapshots')
    expect(appPullTables).toContain('score_snapshots')
    expect(healthEraseSyncTables).toContain('score_snapshots')
    expect(exportedLocalTables).toContain('score_snapshots')
    expect(localTableClasses.score_snapshots).toBe('health')
    expect(localOnlyRecordTables).not.toContain('score_snapshots')
    expect(Object.keys(serverOnlyTables)).not.toContain('score_snapshots')
  })

  // The first is refused or stopped: the second must not come down without it (RF-157, RF-245, RF-264).
  it.each([
    ['score_snapshots', 'health_daily'],
    ['food_days', 'checkins'],
    ['health_number_settings', 'health_numbers'],
  ] as const)('pulls %s before %s', (first, second) => {
    expect(appPullTables.indexOf(first)).toBeLessThan(appPullTables.indexOf(second))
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
