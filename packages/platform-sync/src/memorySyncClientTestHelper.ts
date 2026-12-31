// Test helper only: not exported from the package.
import { createSyncClient } from './syncClient'
import type { SyncClient, SyncClientOptions } from './types'
import { withoutTransaction } from './withoutTransaction'

type MemorySyncClientOptions = Omit<SyncClientOptions, 'inTransaction'> & Partial<Pick<SyncClientOptions, 'inTransaction'>>

/** The real sync client on an outbox and a store in memory. */
export const createMemorySyncClient = (options: MemorySyncClientOptions): SyncClient =>
  createSyncClient({ ...options, inTransaction: options.inTransaction ?? withoutTransaction(options) })
