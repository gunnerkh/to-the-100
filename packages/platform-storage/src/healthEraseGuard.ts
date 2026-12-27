import { healthErasedError, isHealthErasedSince, readHealthEraseCount, readHealthEraseState } from './healthErase'
import { readKnownRestores } from './knownRestores'
import { StorageError } from './StorageError'
import type { SqlDatabase } from './types'

/**
 * The database for one kind of sync pass (RF-131): what a pass read before a health erase is never written after it. Nor is
 * what it asked the server before another pass followed a restore (architecture 5.3.12): that answer can be from before the
 * restore, about rows the server has lost since, and would be stored too late to be sent again.
 */
export type HealthEraseGuard = {
  /**
   * For everything the pass writes. Each write runs in a transaction that first checks for an erase or a followed restore
   * since `begin`, and throws `healthErased` or `restoreFollowed` with nothing written if there was one. Reads are not
   * checked. A pass that follows a restore itself begins again, so it isn't stopped.
   */
  db: SqlDatabase
  /**
   * At the start of every pass: reads the erase count, the health epoch and the restore id in one transaction. Throws `healthErased`
   * while an erase waits for the server: the server still has the deleted records, so a pull would bring them back. Not
   * with `runsWhileErasePending`.
   */
  begin: () => Promise<void>
  /** The epoch `begin` read, for every request of the pass: after an erase the server refuses what is still sent. */
  healthEpoch: () => Promise<number>
  /**
   * The restore of the server this phone followed last (architecture 5.3.12), or null: read in `begin` and the same for the
   * whole pass. Read again after another pass followed a restore, it would let this one go on with what it read before.
   */
  restoreId: () => Promise<string | null>
}

/** Whether a pass, or a guarded write, stopped because the health data was erased since it read. It must be run again. */
export const isHealthErasedError = (error: unknown): boolean => error instanceof StorageError && error.code === 'healthErased'

/** Whether a pass stopped because what it read, or asked the server, is out of date: an erase, or a restore another pass followed. It must be run again. */
export const isOutdatedPassError = (error: unknown): boolean =>
  isHealthErasedError(error) || (error instanceof StorageError && error.code === 'restoreFollowed')

const readLatestRestore = async (db: SqlDatabase): Promise<string | null> => (await readKnownRestores(db)).at(-1) ?? null

/** `runsWhileErasePending`: only for a pass that pulls nothing and sends no health data (RF-136). */
export const createHealthEraseGuard = (db: SqlDatabase, { runsWhileErasePending = false } = {}): HealthEraseGuard => {
  let pass: { eraseCount: number; healthEpoch: number; restoreId: string | null } | null = null

  const current = () => {
    if (pass === null) throw new Error('Health erase guard used before begin()')
    return pass
  }

  // The task gets the plain transaction: the erase and following a restore are exclusive too, so one check at the start
  // covers all of it.
  const guarded: SqlDatabase['transaction'] = async (task) => {
    const { eraseCount, restoreId } = current()
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, eraseCount)) throw healthErasedError()
      if ((await readLatestRestore(transaction)) !== restoreId) {
        throw new StorageError('restoreFollowed', 'Another pass followed a restore of the server since this one began; nothing was written.')
      }
      await task(transaction)
    })
  }

  return {
    db: {
      getAll: (sql, params) => db.getAll(sql, params),
      getFirst: (sql, params) => db.getFirst(sql, params),
      execute: (sql) => guarded((transaction) => transaction.execute(sql)),
      run: (sql, params) => guarded((transaction) => transaction.run(sql, params)),
      transaction: guarded,
      close: () => Promise.reject(new Error('A sync pass cannot close the database')),
    },
    begin: () =>
      db.transaction(async (transaction) => {
        const { healthEpoch, serverErasePending } = await readHealthEraseState(transaction)
        if (serverErasePending && !runsWhileErasePending) throw healthErasedError()
        pass = { eraseCount: await readHealthEraseCount(transaction), healthEpoch, restoreId: await readLatestRestore(transaction) }
      }),
    healthEpoch: async () => current().healthEpoch,
    restoreId: async () => current().restoreId,
  }
}
