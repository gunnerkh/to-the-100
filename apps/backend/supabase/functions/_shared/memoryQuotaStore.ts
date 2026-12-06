import type { AiLogKind } from '@tothe100/core-ai-extraction'
import type { FailureReason, Plan, QuotaState, QuotaStore, Reservation } from './quotaStore.ts'
import { InvalidQuotaInputError } from './quotaStore.ts'

/**
 * In-memory stand-in for the SQL counter, for the edge-function tests only. It follows the same
 * rules as migrations 20261130100100 and 20261201100000 (the pgTAP tests check the SQL itself):
 * Free 3 per local day and 6 in 24 hours; Plus and family 30 per local day and 60 in 24 hours;
 * a slot is held while reserved (in flight) or succeeded; failures are refunds; lab reports
 * never count; finishing is final. After those, the hidden ceiling (RF-16, 20261221100000): 20
 * attempts in the last hour or 60 in 24 hours, of every kind and outcome, refuse with 'hard_ceiling'.
 */

export type MemoryAttempt = {
  id: string
  userId: string
  kind: AiLogKind
  plan: Plan
  localDay: string
  createdAt: number
  status: 'reserved' | 'succeeded' | 'failed'
  failureReason: FailureReason | null
}

export type MemoryQuotaStore = QuotaStore & {
  attempts: MemoryAttempt[]
  setPlan: (userId: string, plan: Plan) => void
  finishCalls: { attemptId: string; succeeded: boolean; failureReason: FailureReason | null }[]
}

export const memoryLimits = {
  freeDaily: 3,
  freeRolling24h: 6,
  paidDaily: 30,
  paidRolling24h: 60,
  ceilingHourly: 20,
  ceilingRolling24h: 60,
}
const hourMs = 60 * 60_000
const inFlightMs = 2 * 60_000
const dayMs = 24 * 60 * 60_000

const localDayOf = (timeZone: string, at: number): string => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
  } catch {
    throw new InvalidQuotaInputError('unknown time zone')
  }
}

export const createMemoryQuotaStore = (now: () => number = Date.now): MemoryQuotaStore => {
  const attempts: MemoryAttempt[] = []
  const plans = new Map<string, Plan>()
  const finishCalls: MemoryQuotaStore['finishCalls'] = []
  let nextId = 1

  const holdsSlot = (attempt: MemoryAttempt): boolean =>
    attempt.kind !== 'lab_report' &&
    (attempt.status === 'succeeded' || (attempt.status === 'reserved' && now() - attempt.createdAt < inFlightMs))

  const usage = (userId: string, day: string, freeOnly: boolean) => {
    const held = attempts.filter((attempt) => attempt.userId === userId && holdsSlot(attempt) && (!freeOnly || attempt.plan === 'free'))
    return {
      today: held.filter((attempt) => attempt.localDay === day).length,
      last24h: held.filter((attempt) => now() - attempt.createdAt < dayMs).length,
    }
  }

  const stateFor = (userId: string, day: string): QuotaState => {
    const plan = plans.get(userId) ?? 'free'
    const free = plan === 'free'
    const daily = free ? memoryLimits.freeDaily : memoryLimits.paidDaily
    const rolling = free ? memoryLimits.freeRolling24h : memoryLimits.paidRolling24h
    const used = usage(userId, day, free)
    return {
      plan,
      localDay: day,
      dailyLimit: daily,
      remaining: Math.max(0, Math.min(daily - used.today, rolling - used.last24h)),
      limitKind: free ? 'free_daily' : 'fair_use',
    }
  }

  return {
    attempts,
    finishCalls,
    setPlan: (userId, plan) => {
      plans.set(userId, plan)
    },
    reserve: async (userId, kind, timeZone): Promise<Reservation> => {
      const localDay = localDayOf(timeZone, now())
      const state = stateFor(userId, localDay)
      if (kind !== 'lab_report' && state.remaining === 0) {
        return { allowed: false, plan: state.plan, localDay, reason: state.plan === 'free' ? 'daily_limit' : 'fair_use' }
      }
      const own = attempts.filter((attempt) => attempt.userId === userId)
      const lastHour = own.filter((attempt) => now() - attempt.createdAt < hourMs).length
      const last24h = own.filter((attempt) => now() - attempt.createdAt < dayMs).length
      if (lastHour >= memoryLimits.ceilingHourly || last24h >= memoryLimits.ceilingRolling24h) {
        return { allowed: false, plan: state.plan, localDay, reason: 'hard_ceiling' }
      }
      const attempt: MemoryAttempt = {
        id: `attempt-${nextId++}`,
        userId,
        kind,
        plan: state.plan,
        localDay,
        createdAt: now(),
        status: 'reserved',
        failureReason: null,
      }
      attempts.push(attempt)
      return { allowed: true, attemptId: attempt.id, plan: state.plan, counts: state.plan === 'free' && kind !== 'lab_report', localDay }
    },
    finish: async (userId, attemptId, succeeded, failureReason) => {
      finishCalls.push({ attemptId, succeeded, failureReason })
      const attempt = attempts.find((candidate) => candidate.id === attemptId && candidate.userId === userId)
      if (!attempt) throw new Error('unknown AI log attempt')
      if (attempt.status !== 'reserved') return
      attempt.status = succeeded ? 'succeeded' : 'failed'
      attempt.failureReason = succeeded ? null : failureReason
    },
    quota: async (userId, timeZone) => stateFor(userId, localDayOf(timeZone, now())),
  }
}
