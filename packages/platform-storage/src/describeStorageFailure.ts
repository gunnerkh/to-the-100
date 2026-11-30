import { StorageError } from './StorageError'

const maxCauseDepth = 5

// A raw key (`x'<64 hex>'`) or any long hex run is replaced, in case a native message ever echoes a statement.
const keyMaterialPattern = /x'[0-9a-fA-F]*'|[0-9a-fA-F]{32,}/g

const redact = (text: string): string => text.replace(keyMaterialPattern, '[redacted]')

const describeOne = (error: unknown): string => {
  if (error instanceof StorageError) return `StorageError(${error.code}): ${error.message}`
  if (error instanceof Error) return `${error.name}: ${error.message}`
  return `Non-error value (${typeof error})`
}

// One line for a development log: the StorageError code and every underlying cause, with key material removed.
// Bound values never reach these messages (statements use parameters), so no answers are included.
export const describeStorageFailure = (error: unknown): string => {
  const parts: string[] = []
  let current: unknown = error
  for (let depth = 0; depth < maxCauseDepth && current !== undefined; depth += 1) {
    parts.push(describeOne(current))
    current = current instanceof Error ? current.cause : undefined
  }
  return redact(parts.join(' <- caused by <- '))
}
