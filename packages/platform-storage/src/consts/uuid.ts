// Record ids the server can take: its `id` columns are `uuid` (RF-89: the profile's old fixed id `local-profile` is not).

const hex = '[0-9a-fA-F]'

/** SQLite GLOB pattern for a uuid in its 8-4-4-4-12 text form. */
export const uuidGlob = [8, 4, 4, 4, 12].map((length) => hex.repeat(length)).join('-')

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isUuid = (value: string): boolean => uuidPattern.test(value)

/** A SQLite expression for a new random (version 4) uuid, lower case. Evaluated once per row. */
export const randomUuidSql = `lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-'
  || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))`
