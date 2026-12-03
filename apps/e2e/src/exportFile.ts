import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { exportFileNamePattern } from './exportTestIds'

// Checks a real "Export my data" file against Hirao's F15 plan 4 and story PD4 (export test plan section 5, EX16-EX27).
// Used on a copy pulled from the phone while the share sheet is open; the phone's builder has its own unit tests
// (Sulaman). Returns a list of problems, empty when the file passes.

export type ExportCheckOptions = {
  /** Every local table that is user data (class health, setting or consent in platform-storage's localTableClasses). */
  userTables: readonly string[]
  /** Sync internals that must never be in the file (class syncInternal). */
  internalTables: readonly string[]
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/
const isoDay = /^\d{4}-\d{2}-\d{2}$/

/** Keys that would mean a secret, a sync internal or raw data we promise not to keep (F15 plan 4). */
const forbiddenKey = /(^|_)(database_?key|db_?key|encryption_?key|secret|password|access_?token|refresh_?token|jwt|outbox|sample_?id|heart_?rate|photo|image|audio|recording)($|_)/i
/** Values that look like a sign-in token or an embedded photo or recording. */
const forbiddenValue = /^(eyJ[A-Za-z0-9_-]{10,}\.|data:(image|audio)\/)/

const walk = (value: unknown, path: string, visit: (path: string, key: string, value: unknown) => void): void => {
  if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${path}[${index}]`, visit))
  else if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      visit(`${path}.${key}`, key, child)
      walk(child, `${path}.${key}`, visit)
    }
  }
}

export const exportFileProblems = (fileName: string, content: string, options: ExportCheckOptions): string[] => {
  const problems: string[] = []
  if (!exportFileNamePattern.test(fileName)) problems.push(`file name "${fileName}" is not tothe100-export-YYYY-MM-DD.json`)
  let file: unknown
  try {
    file = JSON.parse(content)
  } catch {
    return [...problems, 'not valid JSON']
  }
  if (!isRecord(file)) return [...problems, 'the top level is not an object']

  if (file.format !== 'tothe100-export') problems.push(`format is ${JSON.stringify(file.format)}, not "tothe100-export"`)
  if (file.formatVersion !== 1) problems.push(`formatVersion is ${JSON.stringify(file.formatVersion)}, not 1`)
  if (typeof file.exportedAt !== 'string' || !isoDateTime.test(file.exportedAt)) problems.push('exportedAt is not an ISO date and time')
  if (typeof file.appVersion !== 'string' || file.appVersion.length === 0) problems.push('appVersion is missing')
  const fileDay = /(\d{4}-\d{2}-\d{2})\.json$/.exec(fileName)?.[1]
  if (fileDay && typeof file.exportedAt === 'string' && isoDateTime.test(file.exportedAt)) {
    const apart = Math.abs(Date.parse(`${fileDay}T12:00:00Z`) - Date.parse(file.exportedAt)) / 3_600_000
    if (apart > 36) problems.push(`the file name's date ${fileDay} is more than a day from exportedAt ${file.exportedAt}`)
  }

  // phone: every user-data table, nothing internal; settings from secure storage.
  const phone = file.phone
  if (!isRecord(phone)) problems.push('phone section is missing')
  else {
    const tables = phone.tables
    if (!isRecord(tables)) problems.push('phone.tables is missing')
    else {
      for (const table of options.userTables) if (!(table in tables)) problems.push(`phone.tables has no "${table}"`)
      for (const table of Object.keys(tables)) {
        if (options.internalTables.includes(table)) problems.push(`phone.tables has the sync internal "${table}"`)
        else if (!options.userTables.includes(table)) problems.push(`phone.tables has "${table}", which is not a classified user table`)
        const rows = tables[table]
        if (!Array.isArray(rows) || !rows.every(isRecord)) problems.push(`phone.tables.${table} is not a list of rows`)
      }
    }
    if (!isRecord(phone.settings)) problems.push('phone.settings is missing')
    else if (typeof phone.settings.appLock !== 'boolean') problems.push('phone.settings.appLock is not true or false')
  }

  // server: a separate section, or null with serverIncluded false (F15 plan 4; PD4 "(hosted)").
  if (!('server' in file)) problems.push('server is missing (it must be there, null when not included)')
  else if (file.server === null) {
    if (file.serverIncluded !== false) problems.push('server is null but serverIncluded is not false')
  } else if (!isRecord(file.server) || file.server.format !== 'tothe100-server-export') {
    problems.push('server is neither null nor the export-data document')
  } else if (file.serverIncluded === false) problems.push('server is included but serverIncluded is false')

  // No deleted rows in either section (Dr. Fatima, receipt check 5 item 3; architecture 5.3.5; #151, #153 and the
  // server migration 20261213100000): a tombstone is sync bookkeeping, not the person's data.
  const tombstones = (section: string, tables: unknown) => {
    if (!isRecord(tables)) return
    for (const [table, rows] of Object.entries(tables)) {
      if (!Array.isArray(rows)) continue
      rows.forEach((row, index) => {
        if (isRecord(row) && (row.deleted === true || row.deleted === 1)) {
          problems.push(`${section}.${table}[${index}] is a deleted row; exports leave deleted items out`)
        }
      })
    }
  }
  if (isRecord(phone)) tombstones('phone.tables', phone.tables)
  if (isRecord(file.server)) tombstones('server.tables', file.server.tables)

  // Nothing secret, internal or raw anywhere; dates and units as stored.
  walk(file, '$', (path, key, value) => {
    if (forbiddenKey.test(key)) problems.push(`${path}: the key "${key}" must not be in an export`)
    if (typeof value === 'string' && forbiddenValue.test(value)) problems.push(`${path}: looks like a token or an embedded photo or recording`)
    if (/(_at|At)$/.test(key) && value !== null && !(typeof value === 'string' && isoDateTime.test(value))) problems.push(`${path}: not an ISO date and time`)
    if (/^(day|date|quit_date|quitDate)$/.test(key) && value !== null && !(typeof value === 'string' && isoDay.test(value))) problems.push(`${path}: not a YYYY-MM-DD day`)
    if (/_(kg|cm)$/.test(key) && value !== null && typeof value !== 'number') problems.push(`${path}: a stored unit must be a number`)
  })
  return problems
}

/**
 * EF4 (export test plan): F15 plan 4 lists the phone-only settings as "app lock, Need help country, check-in time", but
 * the export has `appLock` only (#147). Key names confirmed by Hirao (architecture 5.4.2 section 8a, EF4):
 * - `needHelpCountry`: the country picked with "Change country" (need-help.md 3.1 and team decision 11, saved on the
 *   phone under `tothe100.need-help-country.v1`), as an ISO 3166-1 alpha-2 code, or null for "Use my phone's region".
 * - `checkInTime`: the daily check-in time, `HH:MM`, or null when it was never set.
 * Kept apart from `exportFileProblems` while EF4 is open, so `export:check` reports it as PENDING and a device run of
 * the other EX cases is not blocked by a known, tracked gap. exportFile.test.ts holds the failing expectation; once the
 * app has both, that test turns red and these checks move into `exportFileProblems`.
 */
export const pendingExportSettings = ['needHelpCountry', 'checkInTime'] as const

export const exportSettingsProblems = (content: string): string[] => {
  let file: unknown
  try {
    file = JSON.parse(content)
  } catch {
    return []
  }
  const settings = isRecord(file) && isRecord(file.phone) ? file.phone.settings : undefined
  if (!isRecord(settings)) return []
  const problems: string[] = []
  if (!('needHelpCountry' in settings)) problems.push('phone.settings has no needHelpCountry (EF4)')
  else if (settings.needHelpCountry !== null && !(typeof settings.needHelpCountry === 'string' && /^[A-Z]{2}$/.test(settings.needHelpCountry))) {
    problems.push('phone.settings.needHelpCountry is neither a two-letter country code nor null')
  }
  if (!('checkInTime' in settings)) problems.push('phone.settings has no checkInTime (EF4)')
  else if (settings.checkInTime !== null && !(typeof settings.checkInTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.checkInTime))) {
    problems.push('phone.settings.checkInTime is neither HH:MM nor null')
  }
  return problems
}

/**
 * The table classes from platform-storage's source (`localTableClasses` in healthErase.ts), so the check follows a new
 * table without a copy of the list here.
 */
export const readLocalTableClasses = (healthEraseSource: string): Record<string, string> => {
  const block = /localTableClasses[^=]*=\s*\{([\s\S]*?)\n\}/.exec(healthEraseSource)?.[1] ?? ''
  return Object.fromEntries([...block.matchAll(/^\s+([a-z_]+):\s*'([a-zA-Z]+)'/gm)].map((match) => [match[1] ?? '', match[2] ?? '']))
}

export const optionsFromClasses = (classes: Record<string, string>): ExportCheckOptions => ({
  userTables: Object.entries(classes)
    .filter(([, tableClass]) => tableClass !== 'syncInternal')
    .map(([table]) => table),
  internalTables: Object.entries(classes)
    .filter(([, tableClass]) => tableClass === 'syncInternal')
    .map(([table]) => table),
})

/** `pnpm --filter @tothe100/e2e export:check <file>`: prints the problems and exits 1 if there are any. */
export const runExportCheck = (filePath: string, healthErasePath: string): number => {
  const options = optionsFromClasses(readLocalTableClasses(readFileSync(healthErasePath, 'utf8')))
  const content = readFileSync(filePath, 'utf8')
  const problems = exportFileProblems(basename(filePath), content, options)
  for (const problem of problems) console.log(`FAIL ${problem}`)
  // EF4 is open: reported, not failed (see exportSettingsProblems). Record it in the run as PENDING EF4.
  for (const problem of exportSettingsProblems(content)) console.log(`PENDING EF4 ${problem}`)
  if (problems.length === 0) console.log(`PASS ${basename(filePath)}: ${options.userTables.length} user tables, no internals, no secrets`)
  return problems.length === 0 ? 0 : 1
}
