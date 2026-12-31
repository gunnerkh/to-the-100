// Test helper only: nothing in the app imports this file.
import type { SqlDatabase, SqlParams } from '@tothe100/platform-storage'

const headStartMs = 50

/**
 * Starts `save` right after the phone runs a statement that `matches`, as a tap at that moment would. Once.
 * The phone's next statement waits up to `headStartMs` for the save. It finishes in that time unless a transaction holds it
 * back, so without one it lands between the two statements.
 */
export const saveAfter = (
  { db }: { db: SqlDatabase },
  matches: (sql: string, params: SqlParams) => boolean,
  save: () => Promise<void>,
) => {
  const { run, getAll } = db
  let saving: Promise<void> | undefined
  const check = async (sql: string, params: SqlParams = []) => {
    if (saving || !matches(sql, params)) return
    saving = save()
    await Promise.race([saving, new Promise((resolve) => setTimeout(resolve, headStartMs))])
  }
  db.run = async (sql, params) => {
    await run(sql, params)
    await check(sql, params)
  }
  db.getAll = async <Result,>(sql: string, params?: SqlParams) => {
    const rows = await getAll<Result>(sql, params)
    await check(sql, params)
    return rows
  }
  return async () => {
    expect(saving).toBeDefined()
    await saving
  }
}
