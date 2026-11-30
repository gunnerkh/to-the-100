import { describe, expect, it } from 'vitest'
import { describeStorageFailure } from './describeStorageFailure'
import { StorageError } from './StorageError'

describe('describeStorageFailure', () => {
  it('gives the StorageError code and every cause', () => {
    const native = new Error('file is not a database')
    const error = new StorageError('migrationFailed', 'Migration 1 "create_profile" failed', { cause: native })

    expect(describeStorageFailure(error)).toBe(
      'StorageError(migrationFailed): Migration 1 "create_profile" failed <- caused by <- Error: file is not a database',
    )
  })

  it('removes a raw key and long hex runs', () => {
    const key = 'c0ffee'.repeat(10) + 'abcd'
    const error = new StorageError('openFailed', 'Opening the database failed at step "setKey"', {
      cause: new Error(`near "PRAGMA key = "x'${key}'"": syntax error; also ${key}`),
    })

    const line = describeStorageFailure(error)

    expect(line).not.toContain(key)
    expect(line).toContain('[redacted]')
  })

  it('describes values that are not errors without printing them', () => {
    expect(describeStorageFailure({ answers: 'private' })).toBe('Non-error value (object)')
  })

  it('stops after five causes', () => {
    let error = new Error('root')
    for (let level = 0; level < 10; level += 1) error = new Error(`level ${level}`, { cause: error })

    expect(describeStorageFailure(error).split('<- caused by <-')).toHaveLength(5)
  })
})
