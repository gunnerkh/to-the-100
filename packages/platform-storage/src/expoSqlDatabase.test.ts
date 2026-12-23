import { describe, expect, it, vi } from 'vitest'
import { openMemoryConnection } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createExpoSqlDatabase } from './expoSqlDatabase'
import { runMigrations } from './runMigrations'

const keyPragma = `PRAGMA key = "x'${'ab'.repeat(32)}'"`

const openKeyed = async () => {
  const connection = await openMemoryConnection({ requireKey: true })
  const db = createExpoSqlDatabase(connection)
  await db.execute(keyPragma)
  return { connection, db }
}

const createNotes = 'CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL) STRICT'

const noteCount = async (db: ReturnType<typeof createExpoSqlDatabase>): Promise<number> =>
  (await db.getFirst<{ count: number }>('SELECT count(*) AS count FROM notes'))?.count ?? -1

describe('createExpoSqlDatabase on a SQLCipher-like connection (bug A1)', () => {
  it('shows the bug: expo-sqlite exclusive transactions open a second connection that has no key', async () => {
    const { connection } = await openKeyed()

    await expect(connection.withExclusiveTransactionAsync((transaction) => transaction.execAsync(createNotes))).rejects.toThrow(
      'file is not a database',
    )
  })

  it('runs every migration on a fresh keyed database', async () => {
    const { db } = await openKeyed()

    const result = await runMigrations(db, migrations)

    expect(result).toMatchObject({ fromVersion: 0, toVersion: migrations.length })
    expect(await db.getFirst('PRAGMA user_version')).toEqual({ user_version: migrations.length })
  })

  it('commits a transaction on the same connection', async () => {
    const { db } = await openKeyed()
    await db.execute(createNotes)

    await db.transaction(async (transaction) => {
      await transaction.run('INSERT INTO notes (body) VALUES (?)', ['kept'])
    })

    expect(await noteCount(db)).toBe(1)
  })

  it('rolls everything back when the task throws, and rethrows the error', async () => {
    const { db } = await openKeyed()
    await db.execute(createNotes)

    const failing = db.transaction(async (transaction) => {
      await transaction.run('INSERT INTO notes (body) VALUES (?)', ['dropped'])
      throw new Error('task failed')
    })

    await expect(failing).rejects.toThrow('task failed')
    expect(await noteCount(db)).toBe(0)
  })

  it('keeps other calls out of an open transaction until it ends', async () => {
    const { db } = await openKeyed()
    await db.execute(createNotes)
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })

    const transaction = db.transaction(async (scope) => {
      await scope.run('INSERT INTO notes (body) VALUES (?)', ['inside'])
      await gate
      throw new Error('rolled back')
    })
    // Started while the transaction is open: it must not see, or join, the uncommitted row.
    const outsideWrite = db.run('INSERT INTO notes (body) VALUES (?)', ['outside'])
    const outsideRead = db.getAll<{ body: string }>('SELECT body FROM notes')
    release()

    await expect(transaction).rejects.toThrow('rolled back')
    await outsideWrite
    expect(await outsideRead).toEqual([{ body: 'outside' }])
  })

  it('lets a nested transaction join the open one', async () => {
    const { db } = await openKeyed()
    await db.execute(createNotes)

    await db.transaction(async (outer) => {
      await outer.run('INSERT INTO notes (body) VALUES (?)', ['outer'])
      await outer.transaction((inner) => inner.run('INSERT INTO notes (body) VALUES (?)', ['inner']))
    })

    expect(await noteCount(db)).toBe(2)
  })

  it('keeps working after a failed statement', async () => {
    const { db } = await openKeyed()

    await expect(db.execute('SELECT * FROM missing_table')).rejects.toThrow()
    expect(await db.getFirst('SELECT 1 AS one')).toEqual({ one: 1 })
  })
})

describe('close (RF-139)', () => {
  it('closing a closed database is not an error, though the connection throws on a second close', async () => {
    const { connection, db } = await openKeyed()
    await db.close()
    await expect(connection.closeAsync()).rejects.toThrow('closeAsync')
    await expect(db.close()).resolves.toBeUndefined()
  })

  it('a close that failed is reported, and the next one closes the connection', async () => {
    const { connection, db } = await openKeyed()
    const closeAsync = vi.spyOn(connection, 'closeAsync').mockRejectedValueOnce(new Error('database is locked'))
    await expect(db.close()).rejects.toThrow('database is locked')
    expect(await db.getFirst('SELECT 1 AS one')).toEqual({ one: 1 })
    await db.close()
    await db.close()
    expect(closeAsync).toHaveBeenCalledTimes(2)
  })
})
