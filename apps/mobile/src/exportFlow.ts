import type { LocalDataExport } from '@tothe100/platform-storage'
import type { ServerDataExport, ServerExportSection } from '@tothe100/platform-sync'

/**
 * "Export my data" (PD4; Hirao's F15 plan 4). One JSON file: the phone's tables as stored, the phone-only settings and,
 * when signed in and online, the server's copy as a separate section, unmerged.
 */
export type ExportDocument = {
  format: 'tothe100-export'
  formatVersion: 1
  exportedAt: string
  appVersion: string
  phone: {
    tables: LocalDataExport
    /** Settings kept outside the database (secure storage). Local only, never synced. */
    settings: { appLock: boolean }
  }
  /** False when the server's copy isn't in the file; `serverNotIncludedReason` says why, in machine words. */
  serverIncluded: boolean
  serverNotIncludedReason: 'noAccount' | 'offline' | 'auth' | 'server' | null
  server: ServerDataExport | null
}

export type ExportDocumentParts = {
  tables: LocalDataExport
  serverSection: ServerExportSection
  appLock: boolean
  appVersion: string
  now: Date
}

export const buildExportDocument = ({ tables, serverSection, appLock, appVersion, now }: ExportDocumentParts): ExportDocument => ({
  format: 'tothe100-export',
  formatVersion: 1,
  exportedAt: now.toISOString(),
  appVersion,
  phone: { tables, settings: { appLock } },
  serverIncluded: serverSection.serverIncluded,
  serverNotIncludedReason: serverSection.serverIncluded ? null : serverSection.reason,
  server: serverSection.server,
})

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** `tothe100-export-YYYY-MM-DD.json`, the phone's local date (F15 plan 4). */
export const exportFileName = (now: Date): string =>
  `tothe100-export-${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}.json`

/**
 * `idle`: nothing running. `preparing`: building and writing the file. `sharing`: the phone's share sheet is open.
 * `failed`: the file couldn't be made or the sheet couldn't open; nothing was shared and no file is left behind.
 */
export type ExportPhase = { kind: 'idle' } | { kind: 'preparing' } | { kind: 'sharing' } | { kind: 'failed' }

/** `notConfirmed`: app lock's prompt was cancelled, nothing was prepared. `shared`: the sheet opened and closed. */
export type ExportOutcome = 'notConfirmed' | 'shared' | 'failed'

export type ExportMyDataDeps = {
  /** App lock's check (`useAppLock().confirmIdentity`): true at once while app lock is off (PD5, A12). */
  confirmIdentity: () => Promise<boolean>
  /** The whole document: the phone's tables and settings, and the server section (which never throws). */
  buildDocument: () => Promise<ExportDocument>
  /** Writes the file into the export folder (not backed up) and answers its URI. */
  writeFile: (name: string, contents: string) => Promise<string>
  /** Opens the share sheet; resolves when it closes, whatever the person chose. */
  share: (uri: string) => Promise<void>
  removeFile: (uri: string) => Promise<void>
  now: () => Date
}

/** Runs one export, telling each phase. A second call while one runs answers `failed` without doing anything. */
export type ExportMyData = (onPhase: (phase: ExportPhase) => void) => Promise<ExportOutcome>

export const createExportMyData = (deps: ExportMyDataDeps): ExportMyData => {
  let isRunning = false
  return async (onPhase) => {
    if (isRunning) return 'failed'
    isRunning = true
    try {
      // Before anything is read, so a cancelled prompt prepares nothing (app lock test plan AL23).
      if (!(await deps.confirmIdentity())) {
        onPhase({ kind: 'idle' })
        return 'notConfirmed'
      }
      onPhase({ kind: 'preparing' })
      let uri: string
      try {
        const now = deps.now()
        uri = await deps.writeFile(exportFileName(now), JSON.stringify(await deps.buildDocument(), null, 2))
      } catch {
        // Not logged: the error can carry stored values.
        onPhase({ kind: 'failed' })
        return 'failed'
      }
      onPhase({ kind: 'sharing' })
      try {
        await deps.share(uri)
      } catch {
        onPhase({ kind: 'failed' })
        return 'failed'
      } finally {
        // The file leaves the phone only through the sheet; it isn't kept afterwards (F15 plan 4, E14 for a kill).
        await deps.removeFile(uri).catch(() => undefined)
      }
      onPhase({ kind: 'idle' })
      return 'shared'
    } finally {
      isRunning = false
    }
  }
}
