// A connection like expo-sqlite's, on a real SQLCipher file: one driver process per connection (driver.c).
import { spawn } from 'node:child_process'
import type { SqlConnection } from '../../src/expoSqlDatabase'

const stoppedExitCode = 86

/** The phone stopped in the middle of the work (driver.c). Every later call on the connection fails with it too. */
export class PhoneStoppedError extends Error {
  override name = 'PhoneStoppedError'
}

export type PhoneStop = {
  /** Stops at this file operation, counted from the open. Nothing is stopped when it is higher than the work needs. */
  atOperation: number
  /** What happens to writes that were not synced yet. */
  loses: 'nothing' | 'everything' | 'everySecond'
}

export type SqlCipherConnection = SqlConnection & {
  /** The upgrade steps whose COMMIT was answered: the version, and the file operations since the open. */
  committedSteps: () => readonly { version: number; operations: number }[]
  /** Ends the process at once, as when the system kills the app: no close, so the -wal file stays. */
  kill: () => Promise<void>
}

type Row = Record<string, unknown>

const sized = (data: Buffer): Buffer => {
  const length = Buffer.alloc(4)
  length.writeUInt32LE(data.length)
  return Buffer.concat([length, data])
}

const count = (value: number): Buffer => {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value)
  return bytes
}

const encodeValue = (value: unknown): Buffer => {
  if (value === null) return Buffer.concat([Buffer.from('n'), sized(Buffer.alloc(0))])
  if (typeof value === 'string') return Buffer.concat([Buffer.from('t'), sized(Buffer.from(value))])
  if (value instanceof Uint8Array) return Buffer.concat([Buffer.from('b'), sized(Buffer.from(value))])
  if (typeof value !== 'number') throw new Error(`Cannot bind a ${typeof value}`)
  const number = Buffer.alloc(8)
  number.writeDoubleLE(value)
  return Buffer.concat([Buffer.from(Number.isInteger(value) ? 'i' : 'f'), sized(number)])
}

const decodeRows = (data: Buffer): Row[] => {
  let at = 0
  const takeCount = () => {
    at += 4
    return data.readUInt32LE(at - 4)
  }
  const takeSized = () => {
    const length = takeCount()
    at += length
    return data.subarray(at - length, at)
  }
  const takeValue = (): unknown => {
    const type = String.fromCharCode(data.readUInt8(at))
    at += 1
    const value = takeSized()
    if (type === 'n') return null
    if (type === 'f') return value.readDoubleLE(0)
    return type === 't' ? value.toString() : new Uint8Array(value)
  }
  const columns = Array.from({ length: takeCount() }, () => takeSized().toString())
  const rows: Row[] = []
  while (at < data.length) rows.push(Object.fromEntries(columns.map((column) => [column, takeValue()])))
  return rows
}

export const openSqlCipherConnection = async (program: string, file: string, stop?: PhoneStop): Promise<SqlCipherConnection> => {
  const child = spawn(program, stop ? [String(stop.atOperation), stop.loses] : [], { stdio: ['pipe', 'pipe', 'inherit'] })
  type Waiting = { resolve: (answer: Buffer) => void; reject: (error: Error) => void }
  const waiting: Waiting[] = []
  let received = Buffer.alloc(0)
  let ended: Error | null = null
  let openVersion: number | null = null
  const committed: { version: number; operations: number }[] = []

  const exited = new Promise<void>((resolve) => {
    const end = (error: Error) => {
      ended ??= error
      for (const { reject } of waiting.splice(0)) reject(ended)
      resolve()
    }
    child.on('error', end)
    // `close`, not `exit`: every answer has been read by then.
    child.on('close', (code) => end(code === stoppedExitCode ? new PhoneStoppedError('The phone stopped') : new Error(`The driver ended (${code})`)))
  })
  child.stdin.on('error', () => undefined) // the process ended: `close` reports it
  child.stdout.on('data', (chunk: Buffer) => {
    received = Buffer.concat([received, chunk])
    while (received.length >= 5 && received.length >= 5 + received.readUInt32LE(1)) {
      const end = 5 + received.readUInt32LE(1)
      const answer = Buffer.from(received.subarray(5, end))
      const isError = received.readUInt8(0) === 1
      received = received.subarray(end)
      const next = waiting.shift()
      if (isError) next?.reject(new Error(answer.toString()))
      else next?.resolve(answer)
    }
  })

  const request = (op: 'O' | 'E' | 'Q' | 'N' | 'C', payload: Buffer): Promise<Buffer> =>
    new Promise((resolve, reject) => {
      if (ended) return reject(ended)
      waiting.push({ resolve, reject })
      child.stdin.write(Buffer.concat([Buffer.from(op), sized(payload)]))
    })

  const query = async (sql: string, params: readonly unknown[] = []): Promise<Row[]> =>
    decodeRows(await request('Q', Buffer.concat([sized(Buffer.from(sql)), count(params.length), ...params.map(encodeValue)])))

  await request('O', Buffer.from(file))

  const connection = {
    execAsync: async (sql: string) => {
      await request('E', Buffer.from(sql))
      const version = /^PRAGMA user_version = (\d+)$/.exec(sql)?.[1]
      if (version) openVersion = Number(version)
      if (sql !== 'COMMIT' || openVersion === null) return
      committed.push({ version: openVersion, operations: (await request('N', Buffer.alloc(0))).readDoubleLE(0) })
      openVersion = null
    },
    runAsync: async (sql: string, params: readonly unknown[]) => {
      await query(sql, params)
      return { lastInsertRowId: 0, changes: 0 }
    },
    getAllAsync: query,
    getFirstAsync: async (sql: string, params: readonly unknown[]) => (await query(sql, params))[0] ?? null,
    closeAsync: async () => {
      await request('C', Buffer.alloc(0))
      child.stdin.end()
      await exited
    },
    committedSteps: () => committed,
    kill: async () => {
      child.kill('SIGKILL')
      await exited
    },
  }
  // Plain rows; the expo types describe the same shapes with overloads.
  return connection as unknown as SqlCipherConnection
}
