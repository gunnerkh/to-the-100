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
 * Self-harm lists, native review of whole languages, agreement texts and contact addresses have gates of their own.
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
  // Found in the check of 2 Jan 2027: health rules and fixes that had no entry here.
  {
    // The rules; RF-214 is signed together with RF-211 (step1-rulings-2026-12-26.md 5.10).
    what: 'RF-211 and RF-214: drinks logged with Snap fill in the drinks answer, also after "No or rarely", and a day with less than 5 g of alcohol counts as "None" (scoring spec 6.8)',
    waitingFor: ['physician'],
  },
  {
    // Not built yet.
    what: 'RF-212 and RF-214: correcting yesterday\'s logged drinks in the morning, and counting drinks logged before the alcohol question was answered',
    waitingFor: ['the fix'],
  },
  {
    // Not built yet. Needed before people can have accounts.
    what: 'RF-267, part 3: the phone tells the account which drinks it knew about when it sends a lower number',
    waitingFor: ['the fix'],
  },
  {
    // Advisor brief D4; self-harm-sheet-rulings-2026-12-04.md, last table, item 7.
    what: 'RF-146 and RF-147: when "An alcohol-free day" is offered, which other ideas show when we don\'t know how much someone drinks, and the safety note for people who drink on 6 or 7 days',
    waitingFor: ['physician', 'mental-health advisor'],
  },
  {
    // A changed value goes back to the founder (decision 31).
    what: 'Alcohol limits, heavy days and the size of a standard drink (scoring spec 13, item 4)',
    waitingFor: ['physician'],
  },
  {
    what: 'Low-weight protection: the limits 18.5 and 22, an old or deleted weight, a weight with a wrong date (RF-277, RF-279, RF-286), and no extra line at a very low weight',
    waitingFor: ['physician'],
  },
  {
    what: 'BMI bands, also from age 65 (scoring spec 13, item 3)',
    waitingFor: ['physician'],
  },
  {
    what: 'The "Is this right?" limits for height, weight and waist',
    waitingFor: ['physician'],
  },
  {
    what: 'Limits and safety lines for blood pressure, blood sugar and cholesterol that people type in',
    waitingFor: ['physician'],
  },
  {
    what: 'Which health reading counts, and that a blood pressure from the health app without an answer is skipped (scoring spec 13, items 11 and 13)',
    waitingFor: ['physician'],
  },
  {
    what: 'RF-285: how long a tobacco answer counts, and the points for vaping (scoring spec 13, item 5)',
    waitingFor: ['physician'],
  },
  {
    what: 'Food groups and salt, sleep regularity without a watch, and every other score value still marked provisional (scoring spec 13, items 6, 9 and 10)',
    waitingFor: ['physician'],
  },
  {
    what: 'The questions about close people, conversations and purpose (scoring spec 13, item 7)',
    waitingFor: ['mental-health advisor'],
  },
  {
    what: 'Meal photos while weight numbers are hidden',
    waitingFor: ['mental-health advisor'],
  },
  {
    what: 'The Need help? page, its crisis lines and its test cases',
    waitingFor: ['mental-health advisor'],
  },
  {
    what: 'RF-250: check-ins made after a "no" to the health agreement are used and sent after a later "yes"',
    waitingFor: ['counsel'],
  },
  {
    what: 'How we make sure that users are adults',
    waitingFor: ['counsel', 'product manager'],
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
