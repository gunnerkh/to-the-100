import { currentScoringConfig } from '@tothe100/core-scoring'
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
 * Self-harm lists, native review of whole languages, agreement texts, contact addresses and WHO-5 have gates of their own.
 *
 * Added by the PR that switches them on (the step 3 rulings name the signers; they come with the step 3 designs, in a PR of
 * their own): blood pressure from the health app (a reading without an answer is skipped, and no warning at a very high number), past days that keep points from
 * workouts, saved strength days, the VO2 max table, logged strength days and the purpose "to show me what I log" (3c), and
 * the text about the person's other phones (3d).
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
    what: '2a: which workouts count as strength (for example not yoga or Pilates), a strength day needs at least 10 minutes of recorded strength, and a week without an answer and without a recorded strength day is left out, not 0',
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
    // Built (2 Jan 2027). What stays are the limits that the step 3 rulings of 2 January 2027 (3.2) accept for Version 1. The
    // mental-health advisor signs only the one about mood and its tags.
    what: 'RF-267 and RF-312: what can still go wrong in a day\'s drinks, food and mood when two phones change it before they sync, or when a reply from the server is lost',
    waitingFor: ['physician', 'mental-health advisor'],
  },
  {
    // Needed before people can have accounts. A written decision can replace only the fix for lost answers (3.2, limit 5).
    what: 'RF-320: after the server was restored from a backup, one phone can make newer answers from the other phone get lost, and answers that the person removed can come back',
    waitingFor: [
      'the fix for removed answers that come back (both parts of RF-320)',
      'the fix for lost answers, or the written decision of the founder and the tech lead to open without it',
    ],
  },
  {
    // Closes choice 2 of architecture 5.3.12, section 14, PR 2 (Dr. Fatima, 2 Jan 2027).
    what: 'Before accounts open, every team phone has the update with migration 32 and then a complete sync with nothing waiting or set aside, or the app is deleted and installed again (what was not sent is then lost). Malik lists the phones and the date of each. No older build goes outside the team.',
    waitingFor: ["Malik's list of the team phones, complete"],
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
    // Counsel: the extra window at very high and very low numbers must stay outside the medical device rules.
    what: 'Limits and safety lines for blood pressure, blood sugar and cholesterol that people type in',
    waitingFor: ['physician', 'counsel'],
  },
  {
    what: 'Which health reading counts (scoring spec 13, item 11)',
    waitingFor: ['physician'],
  },
  {
    what: 'RF-285: how long a tobacco answer counts, the points for vaping and after quitting, and the quit plan for people who only vape (scoring spec 13, item 5)',
    waitingFor: ['physician'],
  },
  {
    what: 'Food groups and the salt rule (scoring spec 13, item 6)',
    waitingFor: ['physician'],
  },
  {
    what: 'Sleep regularity without a watch (scoring spec 13, item 9)',
    waitingFor: ['physician'],
  },
  {
    // Advisor brief D1 and D2. The signed record must name this config version.
    what: `Every other provisional score value, the levels included, in scoring config ${currentScoringConfig.version}`,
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
    // A crisis line that isn't verified doesn't show, so the lines don't wait here.
    what: 'The Need help? page and its test cases',
    waitingFor: ['mental-health advisor'],
  },
  {
    what: 'RF-250: check-ins made after a "no" to the health agreement are used and sent after a later "yes"',
    waitingFor: ['counsel'],
  },
  {
    what: 'How we make sure that users are adults',
    waitingFor: ['counsel'],
  },
  {
    what: 'The intended purpose: a wellness app and not a medical device, in each market',
    waitingFor: ['counsel'],
  },
  {
    // rulings-2026-12-31-setup-profile.md.
    what: 'Birth year, sex and height may be asked without the health agreement',
    waitingFor: ['counsel'],
  },
  {
    // Advisor brief D3 and D4, each for their part. The unchecked-wording gate covers only Azerbaijani and Japanese texts.
    what: 'The English health wording as a whole, and the safety notes',
    waitingFor: ['physician', 'mental-health advisor'],
  },
  {
    what: 'The tone of the quit plan, slips included, and of the mood texts',
    waitingFor: ['mental-health advisor'],
  },
  {
    // Not built yet: feature plan 3e, compliance 6.2. Then the physician signs it.
    what: 'The pregnancy line on Body and Activity',
    waitingFor: ['the fix', 'physician'],
  },
  {
    what: 'Extras: whether "Sauna" and "Water goal" need a safety line',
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
  return `Not signed or fixed yet (pendingSignOffs in apps/mobile/release/signOffGate.ts): ${named}. A ${variant} build needs every signature and fix first.`
}
