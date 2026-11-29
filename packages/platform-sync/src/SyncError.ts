import type { SyncErrorCode } from './types'

// Messages are for logs only. They carry record ids and timestamps, never health values.
export class SyncError extends Error {
  readonly code: SyncErrorCode

  constructor(code: SyncErrorCode, message: string) {
    super(message)
    this.name = 'SyncError'
    this.code = code
  }
}
