import { healthErasedError, isHealthErasedSince, readHealthEraseCount, readHealthEraseState } from './healthErase'
import { readKnownRestores } from './knownRestores'
import { StorageError } from './StorageError'
import type { SqlDatabase } from './types'

/** The database for one kind of sync pass (RF-131): what a pass read before a health erase is never written after it. */
export type HealthEraseGuard = {
  /**
   * For everything the pass writes. Each write runs in a transaction that first checks for an erase since `begin`, and
   * throws `healthErased` with nothing written if there was one. Reads are not checked.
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

/** `runsWhileErasePending`: only for a pass that pulls nothing and sends no health data (RF-136). */
export const createHealthEraseGuard = (db: SqlDatabase, { runsWhileErasePending = false } = {}): HealthEraseGuard => {
  let pass: { eraseCount: number; healthEpoch: number; restoreId: string | null } | null = null

  const current = () => {
    if (pass === null) throw new Error('Health erase guard used before begin()')
    return pass
  }

  // The task gets the plain transaction: the erase is exclusive too, so one check at the start covers all of it.
  const guarded: SqlDatabase['transaction'] = async (task) => {
    const { eraseCount } = current()
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, eraseCount)) throw healthErasedError()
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
        const restoreId = (await readKnownRestores(transaction)).at(-1) ?? null
        pass = { eraseCount: await readHealthEraseCount(transaction), healthEpoch, restoreId }
      }),
    healthEpoch: async () => current().healthEpoch,
    restoreId: async () => current().restoreId,
  }
}
