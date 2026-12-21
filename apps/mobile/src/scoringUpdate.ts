import { calculateScore, type ScoringConfig, type ScoringInput } from '@tothe100/core-scoring'
import { daysBetween } from './homeState'

// Score display rules row 6, "Scoring updated" (RF-113 item 8). Worked out in memory from the versioned configs, never
// stored (Hirao, #423 review, answer 1): the config before the current one, the current config's `releasedOn` and a
// 7-day window, and today's score under the current config against the same inputs under the previous one. Not "the
// first row with the new version" (the backfill writes past days under the new config), and not a local setting (that
// would need sync, erase and export).

/** The line replaces the trend for 7 days: the release day and the 6 days after it. */
export const scoringUpdateDays = 7

export type ScoringUpdateInput = {
  // What today's live score was calculated from, and its number under the current config.
  input: ScoringInput
  score: number | null
  // Today's check-in day (04:00 boundary), "YYYY-MM-DD".
  today: string
  current: ScoringConfig
  // The version shipped before `current` (`previousScoringConfigOf`); null while only one exists.
  previous: ScoringConfig | null
}

/**
 * True when the current config was released in the last 7 days and moved this user's score today by 1 or more. With no
 * number under either config the row is skipped: a change from "Building your score" to a number is not "by 1 or more".
 */
export const isScoringUpdated = ({ input, score, today, current, previous }: ScoringUpdateInput): boolean => {
  if (previous === null || score === null) return false
  const sinceRelease = daysBetween(current.releasedOn, today)
  if (sinceRelease < 0 || sinceRelease >= scoringUpdateDays) return false
  const before = calculateScore(input, previous).score
  return before !== null && Math.abs(score - before) >= 1
}
