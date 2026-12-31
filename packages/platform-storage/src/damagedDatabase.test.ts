// MOB-006: damaged copies of a real SQLCipher file, opened with the app's own open code (testing/sqlcipher).
import { copyFileSync, existsSync, readFileSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { bytesOf, connectTo, copyFile, inventedKey, keyStoreWith, makeFolder, makeOldFile, readFileContent, withFile } from '../testing/sqlcipher/phoneFile'
import { migrations } from './consts/migrations'
import { isDatabaseUnopenable, openEncryptedDatabase } from './openEncryptedDatabase'

const native = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }))

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: native.openDatabaseAsync, deleteDatabaseAsync: vi.fn() }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => new Uint8Array(length).fill(7) }))
vi.mock('./secureStore', () => ({ expoSecureKeyStore: {} }))

const latest = migrations.length
const pageSize = 4096
const folder = makeFolder()
const sound = folder.file('sound.db')
const old = folder.file('old.db')
// The app was killed: its last changes are only in the -wal file.
const waiting = folder.file('waiting.db')

const open = (file: string, key = inventedKey) => openEncryptedDatabase({ name: file, keyStore: keyStoreWith(key), databaseExists: existsSync })
const isUnopenable = (file: string, key = inventedKey) => isDatabaseUnopenable({ name: file, keyStore: keyStoreWith(key) })

const overwrite = (file: string, start: number, length: number) => {
  const bytes = readFileSync(file)
  bytes.fill(0xa7, start, start + length)
  writeFileSync(file, bytes)
}

let copies = 0
const copyOf = (file: string) => {
  copies += 1
  const copy = folder.file(`copy-${copies}.db`)
  copyFileSync(file, copy)
  return copy
}

beforeAll(async () => {
  await makeOldFile(sound, { version: latest, days: 40 })
  await makeOldFile(old, { version: 1, days: 40 })
  await makeOldFile(waiting, { version: latest, days: 40, ending: 'killed' })
}, 120_000)

beforeEach(() => {
  native.openDatabaseAsync.mockImplementation((file: string) => connectTo(file))
})

afterAll(() => folder.remove())

describe('a file that can not be read at all', () => {
  it.each<[string, (file: string) => void, string]>([
    ['the start of page 1', (file) => overwrite(file, 0, 16), inventedKey],
    ['the body of page 1', (file) => overwrite(file, 1000, 200), inventedKey],
    ['cut to 100 bytes', (file) => truncateSync(file, 100), inventedKey],
    ['cut to one page', (file) => truncateSync(file, pageSize), inventedKey],
    ['a wrong key', () => undefined, 'a5'.repeat(32)],
  ])('%s: damaged, also when asked again, and its bytes stay', async (_name, damage, key) => {
    const file = copyOf(sound)
    damage(file)
    const before = bytesOf(file)
    await expect(open(file, key)).rejects.toMatchObject({ code: 'databaseDamaged' })
    expect(await isUnopenable(file, key)).toBe(true)
    expect(bytesOf(file)).toEqual(before)
  })
})

describe('a file that is never called damaged', () => {
  it('a sound one', async () => {
    const file = copyOf(sound)
    const before = bytesOf(file)
    expect(await isUnopenable(file)).toBe(false)
    expect(bytesOf(file)).toEqual(before)
  })

  it('a sound one with a waiting -wal', async () => {
    const file = folder.file('waiting-copy.db')
    copyFile(waiting, file)
    expect(statSync(`${file}-wal`).size).toBeGreaterThan(0)
    expect(await isUnopenable(file)).toBe(false)
    const { db } = await open(file)
    expect(await db.getAll('SELECT * FROM checkins')).not.toHaveLength(0)
    await db.close()
  })

  it('a sound one with a waiting -wal, while the first connection is still open', async () => {
    const file = folder.file('waiting-open.db')
    copyFile(waiting, file)
    const { db } = await open(file)
    await db.execute("INSERT INTO sync_state (key, value) VALUES ('invented', '1')")
    expect(statSync(`${file}-wal`).size).toBeGreaterThan(0)
    expect(await isUnopenable(file)).toBe(false)
    expect(await db.getAll("SELECT value FROM sync_state WHERE key = 'invented'")).toEqual([{ value: '1' }])
    await db.close()
  })

  it('one whose update meets a damaged page: the migration fails, and asking again says no', async () => {
    const pages = readFileSync(old).length / pageSize
    const codes = []
    for (let page = 1; page < pages; page += 1) {
      const file = copyOf(old)
      overwrite(file, page * pageSize + 100, 200)
      const code = await open(file).then(({ db }) => db.close().then(() => 'opened'), (error: { code?: string }) => error.code)
      codes.push(code)
      if (code === 'migrationFailed') expect(await isUnopenable(file)).toBe(false)
    }
    expect(codes).toContain('migrationFailed')
  })

  it('one from a newer version of the app: refused, not touched', async () => {
    const file = copyOf(sound)
    await withFile(file, (db) => db.execute(`PRAGMA user_version = ${latest + 1}`))
    const before = await readFileContent(file)
    await expect(open(file)).rejects.toMatchObject({ code: 'databaseNewerThanApp' })
    expect(await isUnopenable(file)).toBe(false)
    expect(await readFileContent(file)).toEqual(before)
  })
})
