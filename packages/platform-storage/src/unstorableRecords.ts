import { StorageError } from './StorageError'
import type { SqlDatabase } from './types'

// SQLite's words when a table's own rule refuses a value: a CHECK, NOT NULL, or the column's type (STRICT tables). The two
// phones put "Error code 19: " or more before it, so it is found anywhere in the message. Not UNIQUE or FOREIGN KEY: those
// are about other rows, and these can change.
const refusedValue = /\b(?:CHECK|NOT NULL) constraint failed\b|\bcannot store \w+ value in \w+ column\b/

const isRefusedValue = (error: unknown): boolean => error instanceof Error && !(error instanceof StorageError) && refusedValue.test(error.message)

type Attempt = { error: unknown } | null

/** Runs `task` in a savepoint. Undone when it fails, and always with `isTrial`. */
const attempt = async (transaction: SqlDatabase, task: () => Promise<void>, { isTrial = false } = {}): Promise<Attempt> => {
  await transaction.execute('SAVEPOINT server_records')
  let failure: Attempt = null
  try {
    await task()
  } catch (error) {
    failure = { error }
  }
  // A full disk can end the whole transaction. Then this throws, and nothing is taken for a bad record.
  if (failure !== null || isTrial) await transaction.execute('ROLLBACK TO server_records')
  await transaction.execute('RELEASE server_records')
  return failure
}

/**
 * Stores records from the server and returns the ids it left out (RF-230, architecture 5.3.2).
 *
 * The rule: a record is bad for good only when this phone's own table refuses a value in it (`refusedValue`), and refuses it
 * again when the record is stored alone. The same record then fails on every pass until an app update changes the table.
 * Everything else can pass (busy, disk full, database closed, a unique key) or is the phone's own refusal (a `StorageError`:
 * the health agreement, a health erase, a followed restore). It is thrown, so the caller's transaction is undone, the
 * position stays and the same answer comes again. So is a delete that fails: left out, what was deleted elsewhere would stay
 * here.
 *
 * `put` stores on `transaction`, which must be open. The records that are left are stored together, as without a bad one.
 */
export const putStorableRecords = async <TRecord extends { id: string; deleted: boolean }>(
  transaction: SqlDatabase,
  records: readonly TRecord[],
  put: (records: readonly TRecord[]) => Promise<void>,
): Promise<string[]> => {
  const failure = await attempt(transaction, () => put(records))
  if (failure === null) return []
  if (!isRefusedValue(failure.error)) throw failure.error
  const skipped = new Set<string>()
  for (const record of records) {
    if (record.deleted) continue
    const alone = await attempt(transaction, () => put([record]), { isTrial: true })
    if (alone === null) continue
    if (!isRefusedValue(alone.error)) throw alone.error
    skipped.add(record.id)
  }
  if (skipped.size === 0) throw failure.error
  const storable = records.filter(({ id }) => !skipped.has(id))
  if (storable.length > 0) await put(storable)
  return [...skipped]
}
