import type { HealthSaveRefusal, StorageErrorCode } from './types'

// Messages are for logs only. They never contain health values or the database key.
export class StorageError extends Error {
  readonly code: StorageErrorCode
  // Only with `healthConsentRequired` (healthSave.ts).
  readonly refusedAs?: HealthSaveRefusal

  constructor(code: StorageErrorCode, message: string, options?: { cause?: unknown; refusedAs?: HealthSaveRefusal }) {
    super(message, options)
    this.name = 'StorageError'
    this.code = code
    this.refusedAs = options?.refusedAs
  }
}
