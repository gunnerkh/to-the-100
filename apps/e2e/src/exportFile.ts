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

/**
 * EF4 (export test plan; architecture 5.4.2 section 8a, decision 63): the phone-only settings, exactly these keys.
 * - `appLock`: true or false.
 * - `needHelpCountry`: an ISO 3166-1 alpha-2 code in capitals (`ZZ` = "Another country"), or null for "Use my phone's
 *   region". Nothing else: no name, no lower case, no three-letter code.
 * - `checkInTime`: `HH:MM` (00:00-23:59), or null when it was never set.
 * - `language`: `en`, `az` or `ja`, or null when none was chosen (section 8b).
 * - `weightUnit`: `kg` or `lb`; `lengthUnit`: `cm` or `ftIn`; null when none was chosen (language-and-units.md 3).
 * - `extrasEveryDay`: true or false (Me → Extras).
 * - `checkInReminderOn`, `weeklyReviewReminderOn`, `notificationDetails`: true or false (NT7).
 * - `weeklyReviewTime`: `HH:MM`, 08:00 to 21:29, never null: the app has a default (NT3, NT7).
 * Part of every `exportFileProblems` run since #171 put both new keys in the app's file.
 */
export const exportSettingsKeys = [
  'appLock',
  'needHelpCountry',
  'checkInTime',
  'language',
  'weightUnit',
  'lengthUnit',
  'extrasEveryDay',
  'checkInReminderOn',
  'weeklyReviewReminderOn',
  'weeklyReviewTime',
  'notificationDetails',
] as const

const reminderSwitches = ['checkInReminderOn', 'weeklyReviewReminderOn', 'notificationDetails'] as const

const countryCode = /^[A-Z]{2}$/
const checkInTime = /^([01]\d|2[0-3]):[0-5]\d$/

const appLanguages: readonly unknown[] = ['en', 'az', 'ja']

const unitChoices = { weightUnit: ['kg', 'lb'], lengthUnit: ['cm', 'ftIn'] } as const

const settingsProblems = (settings: unknown): string[] => {
  if (!isRecord(settings)) return ['phone.settings is missing']
  const problems: string[] = []
  if (typeof settings.appLock !== 'boolean') problems.push('phone.settings.appLock is not true or false')
  if (!('needHelpCountry' in settings)) problems.push('phone.settings has no needHelpCountry (EF4)')
  else if (settings.needHelpCountry !== null && !(typeof settings.needHelpCountry === 'string' && countryCode.test(settings.needHelpCountry))) {
    problems.push(`phone.settings.needHelpCountry ${JSON.stringify(settings.needHelpCountry)} is neither a two-letter capital country code (or ZZ) nor null`)
  }
  if (!('checkInTime' in settings)) problems.push('phone.settings has no checkInTime (EF4)')
  else if (settings.checkInTime !== null && !(typeof settings.checkInTime === 'string' && checkInTime.test(settings.checkInTime))) {
    problems.push(`phone.settings.checkInTime ${JSON.stringify(settings.checkInTime)} is neither HH:MM nor null`)
  }
  if (!('language' in settings)) problems.push('phone.settings has no language (EF4)')
  else if (settings.language !== null && !appLanguages.includes(settings.language)) {
    problems.push(`phone.settings.language ${JSON.stringify(settings.language)} is none of en, az, ja and null`)
  }
  for (const [key, choices] of Object.entries(unitChoices)) {
    if (!(key in settings)) problems.push(`phone.settings has no ${key} (EF4)`)
    else if (settings[key] !== null && !(choices as readonly unknown[]).includes(settings[key])) {
      problems.push(`phone.settings.${key} ${JSON.stringify(settings[key])} is none of ${choices.join(', ')} and null`)
    }
  }
  if (typeof settings.extrasEveryDay !== 'boolean') problems.push('phone.settings.extrasEveryDay is not true or false')
  for (const key of reminderSwitches) {
    if (typeof settings[key] !== 'boolean') problems.push(`phone.settings.${key} is not true or false (NT7)`)
  }
  const reviewTime = settings.weeklyReviewTime
  if (!(typeof reviewTime === 'string' && checkInTime.test(reviewTime) && reviewTime >= '08:00' && reviewTime < '21:30')) {
    problems.push('phone.settings.weeklyReviewTime is not HH:MM from 08:00 to 21:29 (NT7)')
  }
  for (const key of Object.keys(settings)) {
    if (!(exportSettingsKeys as readonly string[]).includes(key)) problems.push(`phone.settings has "${key}", which is not one of ${exportSettingsKeys.join(', ')} (EF4)`)
  }
  return problems
}

/**
 * RF-100 (first-score-seen.md; Dr. Fatima's sign-off, 17 Dec): `phone.firstScoreSeen`, present only while the phone
 * keeps the first-score mark, is exactly `checkInDay` (`YYYY-MM-DD`) and `description` (plain English text).
 */
export const exportFirstScoreSeenKeys = ['checkInDay', 'description'] as const

const firstScoreSeenProblems = (phone: Record<string, unknown>): string[] => {
  if (!('firstScoreSeen' in phone)) return []
  const entry = phone.firstScoreSeen
  if (!isRecord(entry)) return ['phone.firstScoreSeen is not an object (leave it out when there is no mark)']
  const problems: string[] = []
  if (!(typeof entry.checkInDay === 'string' && isoDay.test(entry.checkInDay))) problems.push('phone.firstScoreSeen.checkInDay is not a YYYY-MM-DD day')
  if (!(typeof entry.description === 'string' && entry.description.length > 0)) problems.push('phone.firstScoreSeen.description is missing')
  for (const key of Object.keys(entry)) {
    if (!(exportFirstScoreSeenKeys as readonly string[]).includes(key)) problems.push(`phone.firstScoreSeen has "${key}", which is not one of ${exportFirstScoreSeenKeys.join(', ')}`)
  }
  return problems
}

/** RF-224 (EX23d): `notes` explains `sleep_sync` when a check-in in the file has it, and is absent otherwise. */
const notesProblems = (file: Record<string, unknown>): string[] => {
  const tables = isRecord(file.phone) && isRecord(file.phone.tables) ? file.phone.tables : {}
  const checkIns = Array.isArray(tables.checkins) ? tables.checkins : []
  const hasSleepSync = checkIns.some((row) => isRecord(row) && 'sleep_sync' in row)
  if (!hasSleepSync) return 'notes' in file ? ['notes is there, but no check-in has sleep_sync'] : []
  const { notes } = file
  // Japanese has its own colon.
  const isExplained = Array.isArray(notes) && notes.every((note) => typeof note === 'string') && notes.some((note) => /^sleep_sync[:：]/.test(note))
  return isExplained ? [] : ['notes does not explain sleep_sync']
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
  if (file.formatVersion !== 2) problems.push(`formatVersion is ${JSON.stringify(file.formatVersion)}, not 2`)
  if (typeof file.exportedAt !== 'string' || !isoDateTime.test(file.exportedAt)) problems.push('exportedAt is not an ISO date and time')
  if (typeof file.appVersion !== 'string' || file.appVersion.length === 0) problems.push('appVersion is missing')
  const fileDay = /(\d{4}-\d{2}-\d{2})\.json$/.exec(fileName)?.[1]
  if (fileDay && typeof file.exportedAt === 'string' && isoDateTime.test(file.exportedAt)) {
    const apart = Math.abs(Date.parse(`${fileDay}T12:00:00Z`) - Date.parse(file.exportedAt)) / 3_600_000
    if (apart > 36) problems.push(`the file name's date ${fileDay} is more than a day from exportedAt ${file.exportedAt}`)
  }

  problems.push(...notesProblems(file))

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
    problems.push(...settingsProblems(phone.settings))
    problems.push(...firstScoreSeenProblems(phone))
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
  if (problems.length === 0) console.log(`PASS ${basename(filePath)}: ${options.userTables.length} user tables, no internals, no secrets`)
  return problems.length === 0 ? 0 : 1
}
