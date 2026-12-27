import { healthConsentPurpose, latestDecisionFirst } from './consents'
import { toMicroseconds } from './serverInstant'
import type { SqlDatabase } from './types'

// Two answers about health information of which the server couldn't tell the order (RF-226, architecture 5.3.13). It marked
// one of them and the "no" counts; Home says so once.

/**
 * `sync_state` key: the ids of the marked answers whose dialog was closed, as JSON. Row ids only: no answer and no
 * consent decision, so it is never queued and not in the export.
 */
export const healthAnswersDifferSeenKey = 'consent.orderNoticeSeen'

type HealthAnswer = {
  id: string
  granted: 0 | 1
  recorded_at: string
  updated_at: string
  device_id: string | null
  phone_decided_at: string | null
  made_after: string | null
  order_unknown_with: string | null
}

// To the microsecond. A time that is missing or can't be read is neither before nor after another.
const compareTimes = (a: string | null, b: string | null): number | null => {
  const [first, second] = [a, b].map((time) => (time === null ? null : toMicroseconds(time)))
  return first == null || second == null ? null : first - second
}
const isLater = (a: string | null, b: string | null) => (compareTimes(a, b) ?? 0) > 0

// The same phone gave it later, or its phone had already received the "yes" (its arrival is `updated_at`).
const isKnownToFollow = (no: HealthAnswer, yes: HealthAnswer): boolean =>
  (no.device_id !== null && no.device_id === yes.device_id && isLater(no.phone_decided_at, yes.phone_decided_at)) ||
  (compareTimes(no.made_after, yes.updated_at) ?? -1) >= 0

/**
 * The marked answers the person has not been told about (architecture 5.3.13, section 7). Of a "yes" and a "no" whose order
 * is not known, while the latest answer is a "no", which need not be the one of the pair. Not after a newer "yes" that
 * counted, and not when that latest "no" is known to come after the "yes": then health is off because the person said so.
 */
export const readHealthAnswersDiffer = async (db: SqlDatabase): Promise<readonly string[]> => {
  const answers = await db.getAll<HealthAnswer & { is_seen: 0 | 1 }>(
    `SELECT id, granted, recorded_at, updated_at, device_id, phone_decided_at, made_after, order_unknown_with,
       id IN (SELECT seen.value FROM sync_state, json_each(sync_state.value) seen WHERE sync_state.key = ?) AS is_seen
     FROM consents WHERE purpose = ? AND deleted = 0 ORDER BY ${latestDecisionFirst}`,
    [healthAnswersDifferSeenKey, healthConsentPurpose],
  )
  const latest = answers[0]
  if (!latest || latest.granted === 1) return []
  const isToldNow = (marked: HealthAnswer): boolean => {
    const other = answers.find(({ id }) => id === marked.order_unknown_with)
    if (!other || other.granted === marked.granted) return false
    const [yes, no] = marked.granted === 1 ? [marked, other] : [other, marked]
    const hasNewerYes = answers.some(
      (answer) => answer.granted === 1 && answer.order_unknown_with === null && answer.id !== yes.id && isLater(answer.recorded_at, no.recorded_at),
    )
    return !hasNewerYes && !isKnownToFollow(latest, yes)
  }
  return answers.filter((answer) => answer.is_seen === 0 && isToldNow(answer)).map(({ id }) => id)
}

/** The person closed the dialog about these answers: it never comes again for them on this phone. */
export const storeHealthAnswersDifferSeen = (db: SqlDatabase, ids: readonly string[]): Promise<void> =>
  db.transaction(async (transaction) => {
    const row = await transaction.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthAnswersDifferSeenKey])
    const stored: unknown = row ? JSON.parse(row.value) : []
    const seen = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      healthAnswersDifferSeenKey,
      JSON.stringify([...new Set([...seen, ...ids])]),
    ])
  })
