import type { FocusDay, NewFocusDay } from '@tothe100/core-scoring'
import type { FocusDaysRepository } from '@tothe100/platform-storage'
import type { ProductEventName } from './sync'
import type { HealthEraseGuard } from './weeklyReviewStore'

// Counted focus days (architecture 5.3.6) in the encrypted database: platform-storage's `focus_days` repository. Each
// insert and undo is queued for sync in the same transaction; a health table, so it syncs under the health-data consent.
export type FocusDaysStore = {
  /** The live rows of one focus week, oldest day first. */
  listFocusDays: (weekStart: string) => Promise<FocusDay[]>
  /**
   * Stores the rows from `markFocusDay` or `automaticFocusDays`, all or none. Rejects when the write fails. `guard`: the
   * erase count read before the focus and Health were; after an erase since then nothing is stored (RF-131, RF-165). Without a
   * valid health agreement it rejects with the reason (`healthSaveRefusalOf`), also after such an erase.
   */
  insertFocusDays: (rows: readonly NewFocusDay[], guard?: HealthEraseGuard) => Promise<FocusDay[]>
  /** Rejects with the reason when the health agreement doesn't count. */
  requireAgreement: () => Promise<void>
  /** Undo: tombstones the rows from `focusDaysToUndo`. Rejects when the write fails. */
  tombstoneFocusDays: (ids: readonly string[]) => Promise<void>
  /** Rows were pulled from another phone, or "Delete my health information" ran: read them again. */
  onExternalChange?: (listener: () => void) => () => void
}

export type FocusDaysStoreDependencies = {
  now: () => Date
  newId: () => string
  deviceId?: string
  /** After a successful write: asks sync for a pass. */
  onSaved?: () => void
  /** A product event after a successful write (RF-22): one `focus_day_counted` per counted day. */
  onEvent?: (name: ProductEventName) => void
  onExternalChange: FocusDaysStore['onExternalChange']
}

export const createFocusDaysStore = (
  repository: Pick<FocusDaysRepository, 'listFocusDays' | 'insertFocusDays' | 'requireAgreement' | 'tombstoneFocusDays'>,
  { now, newId, deviceId, onSaved, onEvent, onExternalChange }: FocusDaysStoreDependencies,
): FocusDaysStore => ({
  listFocusDays: (weekStart) => repository.listFocusDays(weekStart),
  insertFocusDays: async (rows, guard) => {
    const stored = await repository.insertFocusDays(rows, { updatedAt: now().toISOString(), newId, deviceId, ...guard })
    onSaved?.()
    stored.forEach(() => onEvent?.('focus_day_counted'))
    return stored
  },
  requireAgreement: () => repository.requireAgreement(),
  tombstoneFocusDays: async (ids) => {
    await repository.tombstoneFocusDays(ids, { updatedAt: now().toISOString(), deviceId })
    onSaved?.()
  },
  onExternalChange,
})

export type MemoryFocusDaysStore = FocusDaysStore & { rows: FocusDay[]; failNextWrite: boolean; failReads: boolean }

/** In-memory store for tests: `failNextWrite` makes the next write reject, `failReads` makes every read reject. */
export const createMemoryFocusDaysStore = (initial: readonly FocusDay[] = []): MemoryFocusDaysStore => {
  let count = 0
  const failIfAsked = () => {
    if (!store.failNextWrite) return
    store.failNextWrite = false
    throw new Error('write failed')
  }
  const store: MemoryFocusDaysStore = {
    rows: [...initial],
    failNextWrite: false,
    failReads: false,
    listFocusDays: async (weekStart) => {
      if (store.failReads) throw new Error('read failed')
      return store.rows.filter((row) => row.weekStart === weekStart).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    },
    insertFocusDays: async (rows) => {
      failIfAsked()
      const stored = rows.map((row) => ({ ...row, id: `focus-day-${(count += 1)}` }))
      store.rows = [...store.rows, ...stored]
      return stored
    },
    requireAgreement: async () => undefined,
    tombstoneFocusDays: async (ids) => {
      failIfAsked()
      store.rows = store.rows.filter((row) => !ids.includes(row.id))
    },
  }
  return store
}
