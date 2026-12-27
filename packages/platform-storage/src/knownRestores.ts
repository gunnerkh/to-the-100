import type { SqlDatabase } from './types'

// Apart from serverRestore.ts, so the repositories it sends again can use it without an import cycle.

/** `sync_state` key: the ids of the restores this phone has followed, as JSON, the current one last. Not about the person. */
export const serverRestoresKey = 'server.restores'

export const readKnownRestores = async (db: SqlDatabase): Promise<string[]> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [serverRestoresKey])
  const ids: unknown = row ? JSON.parse(row.value) : []
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
}

/**
 * The original stamp of a one-time copy of a setup answer (architecture 5.3.12): the oldest there is, so after a restore the
 * copy fills a gap and never beats a real answer. Queued with it always, also before any restore: later nothing else tells a
 * waiting copy from an answer. A real change of the row empties it. The transport sends it only once a restore is known.
 */
export const setupCopyStamp = '1970-01-01T00:00:00+00:00'
