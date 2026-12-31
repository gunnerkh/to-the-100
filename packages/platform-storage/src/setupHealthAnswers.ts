import { countsAsGrant, healthConsentPurpose, latestDecisionFirst } from './consents'
import { setupHealthDecisionKey } from './setupAnswersKeys'
import type { SqlDatabase } from './types'

// Whether the health answers of an unfinished setup may be kept (docs/compliance/rulings-2026-12-31-setup-profile.md, last
// section). Any "no" this phone hasn't handled clears them, also with a "yes" after it. A "no" from before the "yes" they
// were given under clears nothing. `setupHealthDecisionKey` holds that "yes", or the last "no" that was handled: "yes:<id>"
// or "no:<id>".

/** The onboarding answers without the health answers given in setup. The same text when there are none. */
export type ClearSetupHealthAnswers = (answers: string) => string

type Decision = { id: string; granted: 0 | 1; recorded_at: string }

const decisionColumns = `consents.id, ${countsAsGrant} AS granted, recorded_at`

const latestDecisionIn = (db: SqlDatabase): Promise<Decision | null> =>
  db.getFirst<Decision>(`SELECT ${decisionColumns} FROM consents WHERE purpose = ? AND deleted = 0 ORDER BY ${latestDecisionFirst} LIMIT 1`, [healthConsentPurpose])

// `wasYes`: as it was then. The server can mark a "yes" "order unknown" later, and it then counts as a "no" (RF-226).
type HandledDecision = Decision & { wasYes: 0 | 1 }

// Null: none yet, or the decision is no longer there.
const handledDecisionIn = (db: SqlDatabase): Promise<HandledDecision | null> =>
  db.getFirst<HandledDecision>(
    `SELECT ${decisionColumns}, handled.value LIKE 'yes:%' AS wasYes FROM sync_state AS handled
     JOIN consents ON consents.id = substr(handled.value, instr(handled.value, ':') + 1) AND consents.deleted = 0
     WHERE handled.key = ?`,
    [setupHealthDecisionKey],
  )

// The same time counts as later: nobody knows the order then. So does every "no" while no decision was handled yet.
const hasNoSince = async (db: SqlDatabase, handled: HandledDecision | null): Promise<boolean> =>
  (handled?.wasYes === 1 && handled.granted === 0) ||
  (await db.getFirst(`SELECT 1 AS found FROM consents WHERE purpose = ? AND deleted = 0 AND NOT ${countsAsGrant} AND recorded_at >= ? AND id <> ? LIMIT 1`, [
    healthConsentPurpose,
    handled?.recorded_at ?? '',
    handled?.id ?? '',
  ])) !== null

const isSetupFinished = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS done FROM onboarding_state WHERE id = 1 AND completed_at IS NOT NULL')) !== null

const readDecisions = async (db: SqlDatabase) => {
  const latest = await latestDecisionIn(db)
  const handled = await handledDecisionIn(db)
  // The answer as given, not whether it counts: a "yes" that waits for a new answer keeps them.
  const isKept = latest?.granted === 1 && ((await isSetupFinished(db)) || !(await hasNoSince(db, handled)))
  return { latest, handled, isKept }
}

export const keepsSetupHealthAnswersIn = async (db: SqlDatabase): Promise<boolean> => (await readDecisions(db)).isKept

const markHandled = (transaction: SqlDatabase, latest: Decision | null) =>
  latest === null
    ? transaction.run('DELETE FROM sync_state WHERE key = ?', [setupHealthDecisionKey])
    : transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
        setupHealthDecisionKey,
        `${latest.granted === 1 ? 'yes' : 'no'}:${latest.id}`,
      ])

/**
 * Before a health answer of setup is stored, in its transaction: false when it may not be. The "yes" it is given under is
 * kept from the first answer on; a later "yes" doesn't move it, because a "no" between the two still clears that answer.
 */
export const allowSetupHealthAnswerIn = async (transaction: SqlDatabase): Promise<boolean> => {
  const { latest, handled, isKept } = await readDecisions(transaction)
  if (isKept && handled?.wasYes !== 1) await markHandled(transaction, latest)
  return isKept
}

/**
 * Clears the health answers of an unfinished setup when they may not be kept. The "no" is handled in the same transaction, so
 * only once clearing worked. True: they were cleared, or there were none.
 */
export const clearRefusedSetupAnswersIn = async (transaction: SqlDatabase, clear: ClearSetupHealthAnswers): Promise<boolean> => {
  if ((await isSetupFinished(transaction)) || (await allowSetupHealthAnswerIn(transaction))) return false
  const row = await transaction.getFirst<{ answers: string }>('SELECT answers FROM onboarding_state WHERE id = 1')
  const answers = row && clear(row.answers)
  if (row && answers !== row.answers) await transaction.run('UPDATE onboarding_state SET answers = ? WHERE id = 1', [answers])
  await markHandled(transaction, await latestDecisionIn(transaction))
  return true
}
