import type { ScoreResult } from '@tothe100/core-scoring'
import { addDays, dateOf } from './checkInAnswers'
import { reviewDayOptions } from './consts'
import type { LastWeeklyScore } from './homeState'
import type { ReviewDay } from './onboardingAnswers'
import type { ScoreSnapshotStore } from './scoreSnapshots'

// The Home trend's side of the daily score rows (RF-23 reader 1; score display rules rows 4b, 7 and 8; scoring spec 8).
// The weekly score is the live row of the user's last review day (plan section 3: not stored separately). Read only:
// nothing here writes a row.

/** The last weekly score, under the current scoring config: its number and the pillars measured then. */
export type WeeklyScore = {
  day: string
  score: number
  measured: readonly string[]
}

/** The weekly score as the check-in has read it: `pending` until the first read after a load. */
export type WeeklyScoreState = { status: 'pending' } | { status: 'ready'; weekly: WeeklyScore | null }

const weekdayOf = (reviewDay: ReviewDay): number => reviewDayOptions.find((option) => option.value === reviewDay)?.weekday ?? 0

/**
 * The last completed review day: the latest check-in day before `today` that falls on the review day. Today's row is not
 * final until the day ends, so on review day itself this is the one a week back.
 */
export const lastReviewDayBefore = (today: string, reviewDay: ReviewDay): string => {
  const back = (dateOf(today).getDay() - weekdayOf(reviewDay) + 7) % 7
  return addDays(today, -(back === 0 ? 7 : back))
}

/** The pillars a score measured, as the snapshot stores them (measured with a fraction). */
export const measuredPillarsOf = (result: ScoreResult): string[] =>
  result.pillars.filter((pillar) => pillar.measured && pillar.fraction !== null).map((pillar) => pillar.id)

/**
 * Reads the weekly score for `day`. No live row (no number that day, or erased): null, so Home shows the waiting line
 * (row 4b). A row from another scoring config is recalculated in memory under the current one (row 7, scoring spec 10),
 * so the config change never shows as a rise or fall; the row itself is kept as it is and nothing is stored.
 */
export const readWeeklyScore = async (
  store: Pick<ScoreSnapshotStore, 'rowFor'>,
  { day, configVersion, recalculate }: { day: string; configVersion: string; recalculate: (day: string) => Promise<ScoreResult> },
): Promise<WeeklyScore | null> => {
  const row = await store.rowFor(day)
  if (!row) return null
  if (row.configVersion === configVersion) return { day, score: row.score, measured: Object.keys(row.pillarFractions) }
  const result = await recalculate(day)
  if (result.score === null) return null
  return { day, score: result.score, measured: measuredPillarsOf(result) }
}

const sameSet = (first: readonly string[], second: readonly string[]): boolean => {
  const firstSet = new Set(first)
  const secondSet = new Set(second)
  return firstSet.size === secondSet.size && [...firstSet].every((item) => secondSet.has(item))
}

/** What Home compares with: the weekly score, and whether an area was added or dropped since (row 8). */
export const lastWeeklyScoreFor = (state: WeeklyScoreState, current: ScoreResult): LastWeeklyScore | null | 'pending' => {
  if (state.status === 'pending') return 'pending'
  if (state.weekly === null) return null
  return { score: state.weekly.score, areasChanged: !sameSet(state.weekly.measured, measuredPillarsOf(current)) }
}

export const isSameWeeklyScore = (first: WeeklyScore | null, second: WeeklyScore | null): boolean =>
  first === second ||
  (first !== null && second !== null && first.day === second.day && first.score === second.score && sameSet(first.measured, second.measured))
