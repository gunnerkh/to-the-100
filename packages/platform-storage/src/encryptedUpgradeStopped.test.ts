// The phone stops in the middle of an upgrade of a real SQLCipher file: the app is killed, or the power goes and writes
// that were not synced are lost (testing/sqlcipher/driver.c). Opening again has to finish the upgrade with nothing lost.
import { existsSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { findLosses, withoutMadeUpValues } from '../testing/sqlcipher/nothingLost'
import {
  bytesOf,
  connectTo,
  copyFile,
  damagedPagesIn,
  inventedKey,
  keyStoreWith,
  makeFolder,
  makeOldFile,
  problemsIn,
  readContent,
  readFileContent,
  removeFile,
  type FileContent,
} from '../testing/sqlcipher/phoneFile'
import { PhoneStoppedError, type PhoneStop, type SqlCipherConnection } from '../testing/sqlcipher/sqlCipherConnection'
import { migrations } from './consts/migrations'
import { openEncryptedDatabase } from './openEncryptedDatabase'

const native = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }))

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: native.openDatabaseAsync, deleteDatabaseAsync: vi.fn() }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => new Uint8Array(length).fill(7) }))
vi.mock('./secureStore', () => ({ expoSecureKeyStore: {} }))

const oldVersions = migrations.slice(0, -1).map(({ version }) => version)
const losses: readonly PhoneStop['loses'][] = ['nothing', 'everything', 'everySecond']
/** Phones stopped at the same time. With encryptedUpgrade.test.ts that makes at most 3 busy processes. */
const sideBySide = 2

const folder = makeFolder()
const stops = new Map<string, PhoneStop>()
const connections = new Map<string, SqlCipherConnection>()

/** Opens with the app's code; `stop` ends the driver on the way. */
const open = async (file: string, stop?: PhoneStop) => {
  if (stop) stops.set(file, stop)
  else stops.delete(file)
  return openEncryptedDatabase({ name: file, keyStore: keyStoreWith(inventedKey), databaseExists: existsSync })
}

const committedSteps = (file: string) => connections.get(file)?.committedSteps() ?? []

const isPhoneStop = (error: unknown): boolean =>
  error instanceof PhoneStoppedError || (error instanceof Error && error.cause !== undefined && isPhoneStop(error.cause))

type OldFile = {
  file: string
  before: FileContent
  /** What an upgrade that was not stopped makes of it. */
  upgraded: string
  steps: readonly { version: number; operations: number }[]
}

const comparable = (before: FileContent, after: FileContent): string =>
  JSON.stringify([after.schema, withoutMadeUpValues(before, after)])

const prepare = async (name: string, version: number, days: number): Promise<OldFile> => {
  const file = folder.file(`${name}.db`)
  await makeOldFile(file, { version, days })
  const before = await readFileContent(file)
  const copy = folder.file(`${name}-whole.db`)
  copyFile(file, copy)
  const { db } = await open(copy)
  const after = await readContent(db)
  await db.close()
  return { file, before, upgraded: comparable(before, after), steps: committedSteps(copy) }
}

/** Upgrades `file`, a copy of the old one, stops it, opens it again. Returns everything that is wrong. */
const problemsAfterStop = async (old: OldFile, file: string, stop: PhoneStop): Promise<unknown[]> => {
  copyFile(old.file, file)
  const error = await open(file, stop).then(({ db }) => db.close()).then(() => null, (reason: unknown) => reason)
  // Without this the test could pass because nothing was ever stopped.
  if (!isPhoneStop(error)) return ['the phone was not stopped', String(error)]
  const finished = committedSteps(file).at(-1)?.version ?? old.before.version

  const { db, migration } = await open(file)
  const after = await readContent(db)
  const problems = [...(await problemsIn(db)), ...findLosses(old.before, after)]
  if (migration.fromVersion < finished) problems.push(`version ${finished} was finished, but the file went back to ${migration.fromVersion}`)
  if (comparable(old.before, after) !== old.upgraded) problems.push('not the same as an upgrade that was not stopped')
  await db.close()
  return [...problems, ...(await damagedPagesIn(file))]
}

const expectNothingLost = async (old: OldFile, points: readonly number[], loses: PhoneStop['loses']): Promise<void> => {
  const waiting = [...points]
  const failures: unknown[] = []
  const stopPhones = async () => {
    for (let atOperation = waiting.shift(); atOperation !== undefined; atOperation = waiting.shift()) {
      const file = `${old.file}-${loses}-${atOperation}`
      const problems = await problemsAfterStop(old, file, { atOperation, loses }).catch((error: unknown) => [error])
      // Hundreds of copies: together they would fill the disk, above all when the run is stopped.
      removeFile(file)
      if (problems.length === 0) continue
      failures.push({ atOperation, problems })
      waiting.length = 0 // one place is enough to look into
    }
  }
  await Promise.all(Array.from({ length: sideBySide }, stopPhones))
  expect(failures).toEqual([])
}

const spread = (from: number, to: number, count: number): number[] =>
  Array.from({ length: count }, (_, index) => Math.round(from + ((to - from) * index) / (count - 1)))

beforeAll(() => {
  native.openDatabaseAsync.mockImplementation(async (file: string) => {
    const connection = await connectTo(file, stops.get(file))
    connections.set(file, connection)
    return connection
  })
})

afterAll(() => folder.remove())

describe.each(oldVersions)('version %i, stopped at every file operation of its next upgrade step', (version) => {
  let old: OldFile
  beforeAll(async () => {
    old = await prepare(`step-${version}`, version, 21)
  }, 120_000)

  it.each(losses)('and the disk loses %s', async (loses) => {
    // Three more than the step needs: once its COMMIT was answered, no stop may undo it.
    const lastPoint = (old.steps[0]?.operations ?? 0) + 3
    expect(lastPoint).toBeGreaterThan(6)
    await expectNothingLost(old, spread(1, lastPoint, lastPoint), loses)
  }, 60_000)
})

describe('a file of many years, version 8', () => {
  let old: OldFile
  let end = 0
  beforeAll(async () => {
    old = await prepare('large', 8, 8000)
    end = old.steps.at(-1)?.operations ?? 0
  }, 120_000)

  // Past about 4 MB, SQLite moves the -wal file's pages into the database during the upgrade, not only at the close.
  it('is long enough for the database itself to be written before the upgrade ends', async () => {
    const file = folder.file('large-written.db')
    copyFile(old.file, file)
    await expect(open(file, { atOperation: end, loses: 'nothing' })).rejects.toSatisfy(isPhoneStop)
    expect(bytesOf(file)[0] === bytesOf(old.file)[0]).toBe(false)
  })

  it.each(losses)('loses nothing when stopped at points spread over the whole upgrade, and the disk loses %s', async (loses) => {
    await expectNothingLost(old, spread(1, end, 16), loses)
  }, 60_000)
})
