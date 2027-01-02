import type { SupportedLanguage, TranslationKey } from '@tothe100/core-i18n'
import type { LengthUnit, WeightUnit } from './measureUnits'
import type { LocalDataExport } from '@tothe100/platform-storage'
import { WorkCutOffError, type AccountGate } from './accountGate'
import { defaultReminders } from './onboardingAnswers'
import type { ServerDataExport, ServerExportSection } from '@tothe100/platform-sync'

/**
 * "Export my data" (PD4; Hirao's F15 plan 4). One JSON file: the phone's tables as stored, the phone-only settings and,
 * when signed in and online, the server's copy as a separate section, unmerged.
 */
export type ExportDocument = {
  format: 'tothe100-export'
  /** 2: `notes` (RF-224). */
  formatVersion: 2
  exportedAt: string
  appVersion: string
  /**
   * What a column means that nobody could guess, in the app's language (RF-224; signed by Dr. Fatima, 1 Jan 2027). Each
   * starts with the column's name. Absent when the file has no such column.
   */
  notes?: readonly string[]
  phone: {
    tables: LocalDataExport
    /**
     * Phone-only settings (architecture 5.4.2 section 8a, EF4; F15 plan 4). `appLock` and `needHelpCountry` (two-letter
     * code, null for "Use my phone's region") from secure storage, like `language` (the app language, null when none was
     * chosen) and `weightUnit` and `lengthUnit` ("kg" or "lb", "cm" or "ftIn"; null the same way), and `extrasEveryDay` ("Show Extras every day"); `checkInTime` ("HH:MM", null when never set) from
     * the onboarding answers, so a person finds it without opening the `onboarding_state` row, like the other reminder
     * settings (NT7; as the app uses them, so one never touched has its default). Kept as one object
     * type here: Malik's EF4 check (apps/e2e exportFile.test.ts) reads it from this source.
     */
    settings: {
      appLock: boolean
      needHelpCountry: string | null
      checkInTime: string | null
      language: SupportedLanguage | null
      weightUnit: WeightUnit | null
      lengthUnit: LengthUnit | null
      extrasEveryDay: boolean
      checkInReminderOn: boolean
      weeklyReviewReminderOn: boolean
      weeklyReviewTime: string
      notificationDetails: boolean
    }
    /**
     * The "first score seen" mark while it exists (RF-100; first-score-seen.md, Dr. Fatima's sign-off): its check-in
     * day and a plain English line saying what it is. Absent when there is no mark. Class `health`, like the mark.
     */
    firstScoreSeen?: FirstScoreSeenEntry
    /**
     * The last app-open day while it is stored (RF-53; Dr. Fatima's review of #373): its check-in day and a plain
     * English line saying what it is. Absent when there is none. Class `setting`, like the mark.
     */
    lastOpenDay?: LastOpenDayEntry
  }
  /** False when the server's copy isn't in the file; `serverNotIncludedReason` says why, in machine words. */
  serverIncluded: boolean
  serverNotIncludedReason: ServerNotIncludedReason | null
  server: ServerDataExport | null
}

/**
 * Why the server's copy isn't in the file, from platform-sync's `serverExportSection`. Another account's export makes no
 * file at all (RF-126).
 */
export type ServerNotIncludedReason = 'noAccount' | 'offline' | 'auth' | 'server'

/**
 * The first-score mark as the person reads it in the file. `description` is fixed English, like the file's key names
 * and machine words; only `notes` is translated.
 */
export type FirstScoreSeenEntry = { checkInDay: string; description: string }

/** The last app-open day as the person reads it in the file; `description` is fixed English, like the entry above. */
export type LastOpenDayEntry = { checkInDay: string; description: string }

export type ExportDocumentParts = {
  tables: LocalDataExport
  /** Gives the text of a key in the app's language. */
  translate: (key: TranslationKey) => string
  serverSection: ServerExportSection
  settings: ExportSettings
  /** The mark's check-in day (`readFirstScoreMark`), or null without one. */
  firstScoreSeenDay?: string | null
  /** The last app-open check-in day (`readLastAppOpenDay`), or null without one. */
  lastOpenDay?: string | null
  appVersion: string
  now: Date
}

export type ExportSettings = ExportDocument['phone']['settings']

const localTimePattern = /^([01]\d|2[0-3]):[0-5]\d$/

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const parsedJson = (value: unknown): unknown => {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

const storedAnswers = (tables: LocalDataExport, section: 'rhythm' | 'reminders'): Record<string, unknown> => {
  const answers = parsedJson(tables.onboarding_state?.[0]?.answers)
  const value = isRecord(answers) ? answers[section] : null
  return isRecord(value) ? value : {}
}

const localTimeOrNull = (value: unknown): string | null => (typeof value === 'string' && localTimePattern.test(value) ? value : null)

/**
 * The daily check-in time from the exported `onboarding_state` row (`answers`, `rhythm.checkInTime`), or null when it
 * was never set: no row, no answer, or a value that isn't `HH:MM`. Read as stored, so the onboarding default is not
 * reported as a choice the person made.
 */
export const checkInTimeFrom = (tables: LocalDataExport): string | null => localTimeOrNull(storedAnswers(tables, 'rhythm').checkInTime)

export type ExportReminderSettings = Pick<ExportSettings, 'checkInReminderOn' | 'weeklyReviewReminderOn' | 'weeklyReviewTime' | 'notificationDetails'>

/** The other reminder settings from the same row (`reminders`). One that was never touched is as the app has it. */
export const reminderSettingsFrom = (tables: LocalDataExport): ExportReminderSettings => {
  const stored = storedAnswers(tables, 'reminders')
  const isOn = (key: 'checkInReminderOn' | 'weeklyReviewReminderOn' | 'notificationDetails') => {
    const value = stored[key]
    return typeof value === 'boolean' ? value : defaultReminders[key]
  }
  return {
    checkInReminderOn: isOn('checkInReminderOn'),
    weeklyReviewReminderOn: isOn('weeklyReviewReminderOn'),
    weeklyReviewTime: localTimeOrNull(stored.weeklyReviewTime) ?? defaultReminders.weeklyReviewTime,
    notificationDetails: isOn('notificationDetails'),
  }
}

const serverPart = (serverSection: ServerExportSection): Pick<ExportDocument, 'serverIncluded' | 'serverNotIncludedReason' | 'server'> => {
  if (serverSection.serverIncluded) return { serverIncluded: true, serverNotIncludedReason: null, server: serverSection.server }
  return { serverIncluded: false, serverNotIncludedReason: serverSection.reason, server: null }
}

/** The export entry for the first-score mark's check-in day (RF-100). */
export const firstScoreSeenEntry = (checkInDay: string): FirstScoreSeenEntry => ({
  checkInDay,
  description: `First score seen on ${checkInDay}, waiting to be counted; deleted after 7 days or if you say no.`,
})

/** The export entry for the last app-open day (RF-53). */
export const lastOpenDayEntry = (checkInDay: string): LastOpenDayEntry => ({
  checkInDay,
  description: `The app was last opened on ${checkInDay}; Home uses it to say "Welcome back". Kept on this phone only.`,
})

// The server's export has no `sleep_sync`. Without a check-in no row shows it, so there is nothing to explain.
const notesFor = (tables: LocalDataExport, translate: ExportDocumentParts['translate']): Pick<ExportDocument, 'notes'> =>
  tables.checkins?.some((row) => 'sleep_sync' in row) ? { notes: [translate('me.privacy.export.sleepSyncNote')] } : {}

export const buildExportDocument = ({
  tables,
  translate,
  serverSection,
  settings,
  firstScoreSeenDay = null,
  lastOpenDay = null,
  appVersion,
  now,
}: ExportDocumentParts): ExportDocument => ({
  format: 'tothe100-export',
  formatVersion: 2,
  exportedAt: now.toISOString(),
  appVersion,
  ...notesFor(tables, translate),
  phone: {
    tables,
    settings: {
      appLock: settings.appLock,
      needHelpCountry: settings.needHelpCountry,
      checkInTime: settings.checkInTime,
      language: settings.language,
      weightUnit: settings.weightUnit,
      lengthUnit: settings.lengthUnit,
      extrasEveryDay: settings.extrasEveryDay,
      checkInReminderOn: settings.checkInReminderOn,
      weeklyReviewReminderOn: settings.weeklyReviewReminderOn,
      weeklyReviewTime: settings.weeklyReviewTime,
      notificationDetails: settings.notificationDetails,
    },
    ...(firstScoreSeenDay ? { firstScoreSeen: firstScoreSeenEntry(firstScoreSeenDay) } : {}),
    ...(lastOpenDay ? { lastOpenDay: lastOpenDayEntry(lastOpenDay) } : {}),
  },
  ...serverPart(serverSection),
})

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** `tothe100-export-YYYY-MM-DD.json`, the phone's local date (F15 plan 4). */
export const exportFileName = (now: Date): string =>
  `tothe100-export-${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}.json`

/**
 * `idle`: nothing running. `preparing`: building and writing the file. `sharing`: the phone's share sheet is open.
 * `failed`: the file couldn't be made or the sheet couldn't open. Nothing was shared, and the file is deleted; if that fails, the
 * next app start tries again (RF-183).
 */
export type ExportPhase = { kind: 'idle' } | { kind: 'preparing' } | { kind: 'sharing' } | { kind: 'failed' }

/** `notConfirmed`: app lock's prompt was cancelled, nothing was prepared. `shared`: the sheet opened and closed. */
export type ExportOutcome = 'notConfirmed' | 'shared' | 'failed'

export type ExportMyDataDeps = {
  /**
   * App lock's check (`useAppLock().confirmIdentity`): true at once while app lock is off (PD5, A12). A thrown error
   * counts as not confirmed: nothing is prepared.
   */
  confirmIdentity: () => Promise<boolean>
  /** The whole document: the phone's tables and settings, and the server section (which never throws). */
  buildDocument: () => Promise<ExportDocument>
  /** Writes the file into the export folder (not backed up) and answers its URI. */
  writeFile: (name: string, contents: string) => Promise<string>
  /** Opens the share sheet; resolves when it closes, whatever the person chose. */
  share: (uri: string) => Promise<void>
  /** Closes the open sheet, where the phone allows it (RF-138); `share` then resolves. Never throws. */
  closeShare: () => void
  /** Ends a share whose sheet is gone although it never reported back; true when it did. The file may go then. */
  endAbandonedShare: () => Promise<boolean>
  /** How often the export folder was cleared. A change means a wipe ran: the export makes no file and shares nothing. */
  folderClears: () => number
  removeFile: (uri: string) => Promise<void>
  now: () => Date
  /**
   * RF-126: the file is made as one piece of gated work, and shared only while the gate is still open. When another
   * account comes meanwhile the file goes first, so a sheet that stays open has nothing to give, and then the sheet.
   */
  gate: Pick<AccountGate, 'run' | 'state' | 'onChange'>
}

/**
 * Runs one export, telling each phase. A second call while one runs answers `failed` without a phase, so the row shows
 * nothing, unless the first only waits for a sheet that is gone: then that one ends, its file goes, and a new one starts.
 */
export type ExportMyData = (onPhase: (phase: ExportPhase) => void) => Promise<ExportOutcome>

export const createExportMyData = (deps: ExportMyDataDeps): ExportMyData => {
  let isRunning = false
  let isSharing = false
  let running: Promise<ExportOutcome> | null = null

  const runExport: ExportMyData = async (onPhase) => {
    isRunning = true
    const clearsAtStart = deps.folderClears()
    try {
      // Before anything is read, so a cancelled prompt prepares nothing (app lock test plan AL23).
      if (!(await deps.confirmIdentity().catch(() => false))) {
        onPhase({ kind: 'idle' })
        return 'notConfirmed'
      }
      onPhase({ kind: 'preparing' })
      let uri: string
      let isCutOff = () => deps.folderClears() !== clearsAtStart
      try {
        const now = deps.now()
        uri = await deps.gate.run(async (cutOff) => {
          isCutOff = () => cutOff.aborted || deps.folderClears() !== clearsAtStart
          const contents = JSON.stringify(await deps.buildDocument(), null, 2)
          if (isCutOff()) throw new WorkCutOffError()
          return deps.writeFile(exportFileName(now), contents)
        })
      } catch {
        // Not logged: the error can carry stored values.
        onPhase({ kind: 'failed' })
        return 'failed'
      }
      // Written just before a sign-in began: this file may be another person's by now.
      if (isCutOff() || deps.gate.state() !== 'open') {
        await deps.removeFile(uri).catch(() => undefined)
        onPhase({ kind: 'failed' })
        return 'failed'
      }
      onPhase({ kind: 'sharing' })
      const stopForOtherAccount = () => {
        if (deps.gate.state() !== 'otherAccount') return
        void deps
          .removeFile(uri)
          .catch(() => undefined)
          .then(deps.closeShare)
      }
      const stopWatching = deps.gate.onChange(stopForOtherAccount)
      isSharing = true
      try {
        await deps.share(uri)
      } catch {
        onPhase({ kind: 'failed' })
        return 'failed'
      } finally {
        isSharing = false
        stopWatching()
        // The file leaves the phone only through the sheet; it isn't kept afterwards (F15 plan 4, E14 for a kill).
        await deps.removeFile(uri).catch(() => undefined)
      }
      onPhase({ kind: 'idle' })
      return 'shared'
    } finally {
      isRunning = false
    }
  }

  return async (onPhase) => {
    if (isRunning) {
      if (!isSharing || !(await deps.endAbandonedShare().catch(() => false))) return 'failed'
      // Its file has the same name, so it must be deleted before the new one is written.
      await running
      // Another tap was first.
      if (isRunning) return 'failed'
    }
    running = runExport(onPhase)
    return running
  }
}
