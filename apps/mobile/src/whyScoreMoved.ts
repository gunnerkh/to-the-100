import type { PillarId, ScoreMove, ScoreResult, TobaccoStatus } from '@tothe100/core-scoring'
import type { ReviewDay } from './onboardingAnswers'
import type { ScoreCardView } from './homeState'
import type { ExpiredAnswers } from './setupAnswers'
import { weeklyMovesFor, type WeeklyScoreState } from './scoreTrend'

// Why your score moved (docs/design/why-score-moved.md; Dr. Fatima's rulings, compliance 6.4). Which state the screen
// shows and which area lines it gives. The numbers come from Home's score card and `scoreMoves` (core-scoring); the
// skips (3.3) stay here, in the app.

/** Never more than two area lines (3.2 step 4). */
export const maxAreaLines = 2

export type WhySkipInput = {
  // The tobacco status the score was calculated with; null when not known.
  tobaccoStatus: TobaccoStatus | null
  // An active quit plan, for a smoker or a vaper.
  inQuitPlan: boolean
  // "Hide weight numbers" (profile).
  hideWeight: boolean
}

/**
 * The areas never given a point line, in either direction (3.3): Smoke-free for a current smoker or anyone in a quit
 * plan (a vape-only user not in a plan keeps normal lines), and Body with "Hide weight numbers" on.
 */
export const skippedPillarsFor = ({ tobaccoStatus, inQuitPlan, hideWeight }: WhySkipInput): ReadonlySet<PillarId> => {
  const skipped = new Set<PillarId>()
  if (inQuitPlan || tobaccoStatus === 'current') skipped.add('smokeFree')
  if (hideWeight) skipped.add('body')
  return skipped
}

/** What changed this week (part 3): the scoring update, then the areas added and paused. */
export type WhyChanges = { updated: boolean; added: readonly PillarId[]; paused: readonly PillarId[] }

// `expired`: the areas with an answer that became too old since the review day, each with that answer's day (Dr. Fatima's
// step 1 rulings, 5.7 item 3). Their lines give the month as the reason.

const noChanges: WhyChanges = { updated: false, added: [], paused: [] }

export const hasChanges = (changes: WhyChanges): boolean => changes.updated || changes.added.length > 0 || changes.paused.length > 0

export type WhyTrend = { kind: 'trend'; change: number } | { kind: 'updated' }

export type WhyView =
  // Home's `pending` (and the first load): the skeleton, never a 0.
  | { kind: 'loading' }
  | { kind: 'scoreOff' }
  | { kind: 'scorePaused' }
  // Fewer than 6 areas (H3): no numbers; part 3 when it has items.
  | { kind: 'building'; measured: number; total: number; missing: number | null; changes: WhyChanges; expired: ExpiredAnswers }
  // Baseline days 1-7 (H4).
  | { kind: 'baseline'; day: number; total: number }
  // Day 8 or later with no weekly score, or a weekly score that couldn't be read (H5, row 4b). Never an error look.
  | { kind: 'waiting'; reviewDay: ReviewDay }
  | {
      kind: 'number'
      now: number
      then: { score: number; day: string }
      trend: WhyTrend
      changes: WhyChanges
      // Part 4: at most two, biggest first, skipped areas left out.
      lines: readonly ScoreMove[]
      // Part 6: "No one area moved by a whole point."
      small: boolean
      expired: ExpiredAnswers
    }

/**
 * Part 4 and part 6 (3.2 and 4). The whole-point check counts every area measured in both weeks, the skipped ones too:
 * when the only whole-point movers are skipped, neither part shows (part 6 would not be true).
 */
export const areaLinesFor = (
  moves: readonly ScoreMove[],
  skipped: ReadonlySet<PillarId>,
  { trend, changes }: { trend: WhyTrend; changes: WhyChanges },
): { lines: ScoreMove[]; small: boolean } => ({
  lines: moves.filter((move) => !skipped.has(move.pillarId)).slice(0, maxAreaLines),
  small: trend.kind === 'trend' && trend.change !== 0 && !hasChanges(changes) && moves.length === 0,
})

export type WhyViewInput = {
  // Home's score card, so the screen shows Home's state and numbers (rule 1).
  card: ScoreCardView
  // `useCheckIn`'s `lastWeeklyScore`, the row Home's trend reads.
  weekly: WeeklyScoreState
  result: ScoreResult | null
  skipped: ReadonlySet<PillarId>
  // The answers that became too old after `day`, the review day compared with.
  expiredSince: (day: string) => ExpiredAnswers
}

/** The screen's state, first true row wins, as Home (section 5). Worked out once, when the screen opens (rule 6). */
export const whyViewFor = ({ card, weekly, result, skipped, expiredSince }: WhyViewInput): WhyView => {
  if (card.kind === 'loading') return { kind: 'loading' }
  if (card.kind === 'off') return { kind: 'scoreOff' }
  if (card.kind === 'paused') return { kind: 'scorePaused' }
  // The screen keeps the first view it can show, so an area that no longer counts would stay unexplained.
  if (card.kind === 'building' && weekly.status === 'pending') return { kind: 'loading' }
  const weeklyScore = weekly.status === 'ready' ? weekly.weekly : null
  const moves = result ? weeklyMovesFor(weekly, result) : null
  const expired = weeklyScore ? expiredSince(weeklyScore.day) : {}
  if (card.kind === 'building') {
    return { kind: 'building', measured: card.measured, total: card.total, missing: card.missing, changes: moves ? { updated: false, added: moves.added, paused: moves.paused } : noChanges, expired }
  }
  const { status } = card
  if (status.kind === 'pending') return { kind: 'loading' }
  if (status.kind === 'baseline') return { kind: 'baseline', day: status.day, total: status.total }
  if (status.kind === 'waiting') return { kind: 'waiting', reviewDay: status.reviewDay }
  // Home's trend comes from this same weekly score, so it is here; the guard only keeps the types honest.
  if (!weeklyScore || !moves) return { kind: 'loading' }
  const trend: WhyTrend = status.kind === 'trend' ? { kind: 'trend', change: status.change } : { kind: 'updated' }
  const changes: WhyChanges = { updated: status.kind === 'updated', added: moves.added, paused: moves.paused }
  return {
    kind: 'number',
    now: card.score,
    then: { score: weeklyScore.score, day: weeklyScore.day },
    trend,
    changes,
    expired,
    ...areaLinesFor(moves.moves, skipped, { trend, changes }),
  }
}
