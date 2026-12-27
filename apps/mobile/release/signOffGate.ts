import type { AppVariant } from './appIdentity'

/** A rule or text the team may use before the people who must approve it have signed. */
export type PendingSignOff = {
  /** What waits, with its register or plan ID. */
  what: string
  /** Who still has to sign. */
  waitingFor: readonly string[]
}

/**
 * Everything still waiting for a signature. Only a PR that links the signed record takes an entry, or a name in it, away.
 * Feature plan step 2: 2g (RF-193) and the two workout rules of 2a; 2f adds its entry here.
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
  return `Not signed yet (pendingSignOffs in apps/mobile/release/signOffGate.ts): ${named}. A ${variant} build needs every signature first.`
}
