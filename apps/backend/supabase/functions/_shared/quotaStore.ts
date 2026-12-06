import type { AiLogKind } from '@tothe100/core-ai-extraction'

/**
 * The AI read counter. In production it is the SQL in migrations 20261130100100,
 * 20261201100000 and 20261221100000, reached through PostgREST with the service role (supabaseRest.ts); tests use
 * memoryQuotaStore.ts. Users never call these functions themselves.
 */

export type FailureReason = 'vendor_error' | 'timeout' | 'invalid_response' | 'not_food' | 'connection_lost' | 'cancelled'

export type Plan = 'free' | 'plus' | 'family'

/**
 * 'daily_limit' = Free 3 a day; 'fair_use' = Plus and family 30 a day (founder decision 36); 'hard_ceiling' = the
 * hidden ceiling of 20 attempts an hour and 60 in 24 hours, every kind and outcome (RF-16, migration 20261221100000).
 */
export type RefusalReason = 'daily_limit' | 'fair_use' | 'hard_ceiling'

export type Reservation =
  | { allowed: true; attemptId: string; plan: Plan; counts: boolean; localDay: string }
  | { allowed: false; plan: Plan; localDay: string; reason: RefusalReason }

export type LimitKind = 'free_daily' | 'fair_use'

export type QuotaState = {
  plan: Plan
  localDay: string
  dailyLimit: number
  remaining: number
  limitKind: LimitKind
}

export type QuotaStore = {
  reserve: (userId: string, kind: AiLogKind, timeZone: string) => Promise<Reservation>
  finish: (userId: string, attemptId: string, succeeded: boolean, failureReason: FailureReason | null) => Promise<void>
  quota: (userId: string, timeZone: string) => Promise<QuotaState>
}

/** The database refused an argument (unknown time zone, kind). Maps to HTTP 400. */
export class InvalidQuotaInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidQuotaInputError'
  }
}
