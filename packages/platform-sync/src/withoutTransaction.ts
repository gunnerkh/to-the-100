import type { SyncClientOptions, SyncLocal } from './types'

/**
 * `inTransaction` for an outbox and a store outside the phone's database: the steps run one by one. For memory stores
 * only. With the real database, an answer the person saves between two steps would be lost.
 */
export const withoutTransaction =
  (local: SyncLocal): SyncClientOptions['inTransaction'] =>
  (task) =>
    task(local)
