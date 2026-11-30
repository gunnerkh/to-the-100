import { StorageError } from '@tothe100/platform-storage'
import { logStorageFailure } from './storageFailureLog'

const failure = new StorageError('migrationFailed', 'Migration 1 "create_profile" failed', {
  cause: new Error('file is not a database'),
})

describe('logStorageFailure', () => {
  let warn: jest.SpyInstance

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('logs the StorageError code and its cause in development builds', () => {
    logStorageFailure('onboarding', failure, true)

    expect(warn).toHaveBeenCalledWith(
      '[storage] onboarding could not load: StorageError(migrationFailed): Migration 1 "create_profile" failed <- caused by <- Error: file is not a database',
    )
  })

  it('logs nothing in release builds', () => {
    logStorageFailure('onboarding', failure, false)

    expect(warn).not.toHaveBeenCalled()
  })
})
