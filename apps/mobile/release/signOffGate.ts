import type { AppVariant } from './appIdentity'

/** A rule or text the team may use before the people who must approve it have signed, or before a known limit is solved. */
export type PendingSignOff = {
  /** What waits, with its register or plan ID. */
  what: string
  /** Who still has to sign, or which fix must come first. */
  waitingFor: readonly string[]
}

/**
 * Everything still waiting for a signature or a fix. Only a PR that links the signed record, or that makes the fix, takes an
 * entry, or a name in it, away.
 * Feature plan step 2: 2g (RF-193), the two workout rules of 2a, and 2f.
 */
export const pendingSignOffs: readonly PendingSignOff[] = [
  {
    what: 'RF-193: a reading of blood pressure, blood sugar or cholesterol answered "No" or "Not sure" is left out of the score',
    waitingFor: ['physician'],
  },
  {
    // rulings-2026-12-27-active-minutes.md, section 5, items 1 to 5.
    what: '2a: active minutes from recorded workouts (which kinds count once or double, every walk, wheelchair activity, recorded workouts can only raise the Activity result, the 8 hours)',
    waitingFor: ['physician'],
  },
  {
    // Section 5, item 6.
    what: '2a: a strength day needs at least 10 minutes of recorded strength, and a week without an answer and without a recorded strength day is left out, not 0',
    waitingFor: ['physician'],
  },
  {
    what: '2f: our three alcohol questions and what their answers do (docs/compliance/alcohol-questions-2026-12-27.md 6)',
    waitingFor: ['physician', 'mental-health advisor', 'counsel', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'],
  },
  {
    what: 'Leave blood sugar out of my score (advisor item 8)',
    waitingFor: ['physician', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'],
  },
  {
    what: 'RF-249: Activity is scored only after "No" to the wheelchair question (PRD-002, scoring spec 6.1)',
    waitingFor: ['physician', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'],
  },
  {
    what: 'SCO-003: in a break from check-ins, Food keeps its last value for up to 14 days (scoring spec 5)',
    waitingFor: ['physician', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'],
  },
  // The signatures for 2f don't solve this one, so it stands on its own (Dr. Fatima, 31 Dec 2026).
  {
    what: 'RF-246: alcohol answers from before the latest "No or rarely" can count again when another phone sends them late',
    waitingFor: ['the fix'],
  },
]

/**
 * The sign-off gate (Dr. Fatima's rulings of 26 Dec 2026, feature plan step 2): a preview build (it reaches testers
 * outside the team) or a production build refuses to ship while anything waits for a signature. Local and development
 * builds stay with the team, so they may build. Null: no problem.
 */
export const signOffReleaseProblem = (variant: AppVariant, pending: readonly PendingSignOff[] = pendingSignOffs): string | null => {
  if (variant === 'local' || variant === 'development') return null
  if (pending.length === 0) return null
  const named = pending.map(({ what, waitingFor }) => `${what} (${waitingFor.join(', ')})`).join('; ')
  return `Not signed or fixed yet (pendingSignOffs in apps/mobile/release/signOffGate.ts): ${named}. A ${variant} build needs every signature and fix first.`
}
