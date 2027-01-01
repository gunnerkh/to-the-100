import { scoreMoves, type PillarFractionMap, type PillarId, type ScoreMoves, type ScoreResult } from '@tothe100/core-scoring'
import type { ScoreSnapshotRecord } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import type { LastWeeklyScoreState } from './homeState'
import { lastReviewDay, type ReviewDayHistory } from './reviewDays'
import { measuredPillarsOf, toScoreSnapshotInput, type ScoreSnapshotStore } from './scoreSnapshots'

// The Home trend's side of the daily score rows (RF-23 reader 1, and What changed, reader 2; score display rules rows 4b, 7 and 8; scoring spec 8).
// The weekly score is the live row of the user's last review day (plan section 3: not stored separately). Read only:
// nothing here writes a row.

/**
 * The last weekly score, under the current scoring config: its number and the fraction of each pillar measured then
 * (an absent pillar was not measured), for Why your score moved (`scoreMoves`).
 */
export type WeeklyScore = {
  day: string
  score: number
  fractions: PillarFractionMap
}

/** The weekly score as the check-in has read it: `pending` until the first read after a load. */
export type WeeklyScoreState = { status: 'pending' } | { status: 'ready'; weekly: WeeklyScore | null }

/**
 * Home's baseline inputs, read with the weekly score: `pending` until then. `day` is the earliest day with a daily score
 * row (null with no row); `eraseFloorDay` the local day of the stored Health import floor, set by "Delete my health
 * information" (null before any erase). Both null when they can't be read.
 */
export type EarliestScoreDayState = { status: 'pending' } | { status: 'ready'; day: string | null; eraseFloorDay: string | null }

/**
 * The last completed review day: the latest one before `today`. Today's row is not
 * final until the day ends, so on review day itself this is the one a week back.
 */
export const lastReviewDayBefore = (today: string, history: ReviewDayHistory): string => lastReviewDay(history, addDays(today, -1))

/**
 * The last in-memory recalculation of a row from another config (row 7), kept by the read's key plus the row's and the
 * current config version (Hirao, #423 review 3): recalculated only when the key changes, not on every answer. The
 * caller's key names what the review day is scored from (load, review day, past-day answer changes). A ref from the caller.
 */
export type WeeklyRecalculationCache = { current: { key: string; weekly: WeeklyScore | null } | null }

/** The ids of the pillars a score measured, the same set a snapshot stores (`measuredPillarsOf`). */
export const measuredPillarIds = (result: ScoreResult): string[] => measuredPillarsOf(result).map((pillar) => pillar.id)

/**
 * Reads the weekly score for `day`. No live row (no number that day, or erased): null, so Home shows the waiting line
 * (row 4b). A row from another scoring config is recalculated in memory under the current one (row 7, scoring spec 10),
 * so the config change never shows as a rise or fall; the row itself is kept as it is and nothing is stored. With a
 * `cache`, that recalculation runs once for its `key` and the row's and current config versions.
 */
export const readWeeklyScore = async (
  store: Pick<ScoreSnapshotStore, 'rowFor'>,
  {
    day,
    configVersion,
    recalculate,
    cache,
  }: {
    day: string
    configVersion: string
    /** Null: it may not be worked out now. That isn't cached, so the next read tries again. */
    recalculate: (day: string, row: ScoreSnapshotRecord) => Promise<ScoreResult | null>
    cache?: { key: string; entry: WeeklyRecalculationCache }
  },
): Promise<WeeklyScore | null> => {
  const row = await store.rowFor(day)
  if (!row) return null
  if (row.configVersion === configVersion) return { day, score: row.score, fractions: row.pillarFractions }
  const cacheKey = cache ? `${cache.key}|${row.configVersion}|${configVersion}` : null
  if (cache && cache.entry.current?.key === cacheKey) return cache.entry.current.weekly
  const result = await recalculate(day, row)
  if (result === null) return null
  const weekly = result.score === null ? null : { day, score: result.score, fractions: toScoreSnapshotInput(result).pillarFractions }
  if (cache && cacheKey !== null) cache.entry.current = { key: cacheKey, weekly }
  return weekly
}

const sameFractions = (first: PillarFractionMap, second: PillarFractionMap): boolean => {
  const firstKeys = Object.keys(first) as (keyof PillarFractionMap)[]
  return firstKeys.length === Object.keys(second).length && firstKeys.every((id) => second[id] === first[id])
}

/**
 * What moved the score since the last weekly score (`scoreMoves`, why-score-moved 3.4): the areas added and paused, and
 * each whole-point move. Null while the weekly score is read or when there is none (row 4b): nothing to compare with.
 */
export const weeklyMovesFor = (state: WeeklyScoreState, current: ScoreResult): ScoreMoves | null =>
  state.status === 'ready' && state.weekly !== null ? scoreMoves(current, state.weekly.fractions) : null

/** The areas measured now that were not at the weekly score (`added`), and the other way round (`paused`), in Home order. */
export type AreaChanges = { added: readonly string[]; paused: readonly string[] }

/**
 * What changed this week (pillar-detail 14.4): the areas added and the areas no longer counted since the last weekly
 * score, the same comparison as Home's row 8 (both from `scoreMoves`). Nothing while the weekly score is read or when
 * there is none (row 4b).
 */
export const areaChangesFor = (state: WeeklyScoreState, current: ScoreResult): AreaChanges => {
  const moves = weeklyMovesFor(state, current)
  return moves ? { added: moves.added, paused: moves.paused } : { added: [], paused: [] }
}

/**
 * The line for an area that no longer counts. A health reading can be recent and not count (Dr. Fatima, 27 Dec 2026), and
 * so can steps, without "No" to the wheelchair question (31 Dec 2026).
 */
export const pausedAreaKey = (id: PillarId, wheelchair: boolean | null) => {
  if (id === 'healthNumbers' || (id === 'activity' && wheelchair === true)) return 'scoreInfo.change.pausedHealthNumbers'
  return isPausedForQuestion(id, wheelchair) ? 'scoreInfo.change.pausedActivityQuestion' : 'scoreInfo.change.paused'
}

/** Activity waits for the wheelchair question: its line has the link "Answer the question". */
export const isPausedForQuestion = (id: PillarId, wheelchair: boolean | null): boolean => id === 'activity' && wheelchair === null

/** What Home compares with: the weekly score, and whether an area was added or paused since (row 8, from `scoreMoves`). */
export const lastWeeklyScoreFor = (state: WeeklyScoreState, current: ScoreResult): LastWeeklyScoreState => {
  if (state.status === 'pending') return state
  if (state.weekly === null) return { status: 'ready', weekly: null }
  const { added, paused } = scoreMoves(current, state.weekly.fractions)
  return { status: 'ready', weekly: { score: state.weekly.score, areasChanged: added.length > 0 || paused.length > 0 } }
}

/** Same day, score and pillar fractions: a re-read that changed nothing keeps the old object (no re-render). */
export const isSameWeeklyScore = (first: WeeklyScore | null, second: WeeklyScore | null): boolean =>
  first === second ||
  (first !== null && second !== null && first.day === second.day && first.score === second.score && sameFractions(first.fractions, second.fractions))
