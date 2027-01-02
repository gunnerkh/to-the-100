import { calculateScore, countsSteps, currentScoringConfig, isPeriodicAnswerCurrent, measuredPillars, readingDayFor, type MeasuredPillar, type PillarId, type ScoreResult, type StoredHealthReading } from '@tothe100/core-scoring'
import { toLocalDateKey, type HealthCoverageReport } from '@tothe100/platform-health'
import {
  isChangeOnDay,
  isDeletionOnDay,
  unreadableChangesDay,
  type CheckInRecord,
  type NoteScoringAnswersOptions,
  type PillarFractions,
  type RemoveScoreSnapshotOutcome,
  type SaveScoreSnapshotOptions,
  type SaveScoreSnapshotOutcome,
  type ScoreChange,
  type ScoreSnapshotInput,
  type ScoreSnapshotRecord,
  type ScoreSnapshotRepository,
  type ScoringAnswerChanges,
  type ScoringAnswerValues,
  type ShownScoreOutcome,
} from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays, dateOf } from './checkInAnswers'
import { checkInHistoryFor, checkInScoringInputFor, isFoodCarriedOn } from './checkInScore'
import type { RecordedWorkouts } from './healthWorkouts'
import { daysBetween } from './homeState'
import type { OnboardingAnswers } from './onboardingAnswers'
import type { ScoringQuitPlan, TobaccoRowValues } from './quitPlan'
import type { ReadingsForScore } from './savedReadings'
import { areasKeptOn, scoringAnswerValues, withStoredAreas, type ScoringAnswerSources } from './scoringAnswers'
import { weeklyScoringSources, type WeeklyScoringData } from './weeklyReviewScore'
import type { HealthEraseGuard } from './weeklyReviewStore'

// The writer of the daily score (RF-23 PR C, RF-223). The rules in words: docs/scoring/scoring-spec.md 8.1.
// - Today's row is written after every recalculation (useCheckInState) from the score Home shows, and removed when that
//   score has no number (`saveShown`).
// - A past day without a row stays empty: it is never written later. One with a row is scored again when something about it
//   arrives late: yesterday on each load (late Health data), a day whose answer is saved later, the days a changed weekly
//   answer counts on, and the days a late reading, or a deleted reading, weight, waist or night counts on
//   (`scoreSnapshots.changes`, the stored list, so closing the app in between loses nothing). It keeps the areas of
//   `areasPastDayKeeps`, and its row goes when it has no number any more.
// - Never a row from an older scoring config, a day more than 7 days back, before the onboarding day, or on or before the
//   Health import floor's day (an erased day is not rescored from what is left).
// - A health reading counts on a past day only if it was measured and saved by that day (scoring spec 6.5), so one saved
//   today with last week's date changes no earlier score.
// - Past days, removals and the note of changed answers wait for this phone's first full pull when signed in (RF-113 2).

/** How far back a past day is still scored again (Hirao, Q3). */
export const pastDayCount = 7

/**
 * The pillars a score measured, as a snapshot stores them: measured, with a fraction. The Home trend and `scoreMoves` use
 * the same set (core-scoring's `measuredPillars`, the one source).
 */
export const measuredPillarsOf = (result: ScoreResult): MeasuredPillar[] => measuredPillars(result.pillars)

/** What Progress shows of a past day's stored score. */
export type PastScore = Pick<ScoreSnapshotRecord, 'score' | 'configVersion' | 'pillarFractions'>

/** What is stored from a score: measured pillars only, an unmeasured pillar absent (never 0). */
export const toScoreSnapshotInput = (result: ScoreResult): ScoreSnapshotInput => {
  const pillarFractions: Partial<Record<string, number>> = {}
  for (const pillar of measuredPillarsOf(result)) pillarFractions[pillar.id] = pillar.fraction
  return { score: result.score, measuredCount: result.measuredCount, configVersion: result.configVersion, pillarFractions: pillarFractions as PillarFractions }
}

/** The last moment of a check-in day: one millisecond before the next day's 04:00 (`checkIn.dayStartsAt`), local time. */
export const checkInDayEnd = (day: string): Date => {
  const { hour, minute } = currentScoringConfig.checkIn.dayStartsAt
  const next = dateOf(addDays(day, 1))
  return new Date(next.getFullYear(), next.getMonth(), next.getDate(), hour, minute, 0, -1)
}

/** Everything a day's score is calculated from. The same sources the live score in useCheckInState reads. */
export type DayScoringSources = {
  answers: OnboardingAnswers
  /** Check-ins covering the 30 days that end on the day (more is fine: the day's history picks its own). */
  records: readonly CheckInRecord[]
  country: string
  /** The Health import as read at load (30 local days ending today), or null. */
  health: HealthCoverageReport | null
  /** Recorded workouts, read at load. Left out: switched off, and past days don't follow their rules either. */
  workouts?: RecordedWorkouts
  /** Weekly review answers, when the review store is ready; null otherwise. */
  weekly: WeeklyScoringData | null
  quitPlan: ScoringQuitPlan | null
  tobaccoRow: TobaccoRowValues | null
  /** The saved health readings, as they are now; null when they aren't read. */
  readings: ReadingsForScore | null
  /** The check-in day setup finished (`setupDayFor`); null when not known. */
  setupDay: string | null
}

// Health as the phone saw it at the end of `day`. Steps are dated by calendar day, and the live score drops the last one
// as "today, still going" (`lastDayIsToday`): at the end of a check-in day (before 04:00 the next morning) the calendar
// day is the next one, so steps keep entries up to the day after and that one is dropped. Nights are dated by the
// wake-up day, so they stop at the day. For today this keeps everything, which is what the gate test checks.
const healthAtEndOf = (health: HealthCoverageReport | null, day: string): HealthCoverageReport | null => {
  if (!health) return null
  const lastStepsDate = addDays(day, 1)
  return {
    ...health,
    days: health.days.filter((entry) => entry.date <= lastStepsDate),
    nights: health.nights.filter((entry) => entry.date <= day),
  }
}

/**
 * The score of a check-in day as the live score would have had it at the day's end (Hirao, Q3): `now` is the day's end,
 * and check-ins, food and Health data stop at that day; weekly and periodic answers count up to that day (core-scoring
 * leaves out answers with a negative age, so the latest one on or before the day counts).
 *
 * Accepted approximation (Q3): the onboarding answers, the profile (birth year, height, sex), the tobacco row and the
 * quit plan are used at their current value, not as they were on that day; `scoreAgainForDay` then keeps the areas of
 * `areasPastDayKeeps`. On the last day of a year the age is counted at the day's end, which is already the next year, so
 * 31 December scored again can be one year older than the live score was that evening.
 */
export const scoreForDay = (day: string, sources: DayScoringSources): ScoreResult => {
  const dateKeys = checkInHistoryFor(day)
  const records = sources.records.filter((record) => record.day >= dateKeys[0]! && record.day <= day)
  const dayEnd = checkInDayEnd(day)
  const input = checkInScoringInputFor(sources.answers, records, {
    now: dayEnd,
    country: sources.country,
    dateKeys,
    setupDay: sources.setupDay,
    health: healthAtEndOf(sources.health, day),
    workouts: sources.workouts,
    weekly: sources.weekly
      ? weeklyScoringSources(sources.weekly, day, sources.answers.profile.heightCm, sources.workouts && { workouts: sources.workouts, now: dayEnd })
      : undefined,
    quitPlan: sources.quitPlan,
    tobaccoRow: sources.tobaccoRow,
    readings: sources.readings,
    readingsSavedBy: dayEnd,
  })
  return calculateScore(input)
}

/** Why a past day keeps an area as its row has it. */
export type KeptAreaReason =
  /** An answer that decides it changed after that day (RF-219). */
  | 'answerChanged'
  /** Its weight from the health app was replaced by a newer one; only one weight is saved (RF-234). */
  | 'weightReplaced'
  /** Health returned nothing at all of the type it is measured with: turned off, disconnected, or the read failed. */
  | 'healthTypeEmpty'
  /** No reading it may have used was deleted, so another answer or date came later (Dr. Fatima, 27 December 2026). */
  | 'noReadingDeleted'
  /** One was deleted, but another that was saved by then was corrected after that day, which can also explain it. */
  | 'readingCorrected'
  /**
   * Its row has no Food, and Food would only be a carried value (SCO-003). The row is from before that rule or from a phone
   * on an older version, or a late answer made the carried value. The rule adds Food to no day before yesterday.
   */
  | 'foodNotCarriedThen'
  /**
   * Steps don't count for this person now: they use a wheelchair, or haven't answered (scoring spec 6.1). Its row can have
   * Activity from before the answer or that rule. Yesterday too: the comparison then says that Activity is not counted now.
   */
  | 'stepsNotCounted'
  /**
   * The tobacco answer was given after that day. The same answer again only moves its date, which `answerChanged` doesn't see:
   * without this a day on which the earlier one was too old to count would get Smoke-free back (RF-285).
   */
  | 'tobaccoAnsweredLater'
  /** It isn't known which workouts there were, and the new result would be lower (Dr. Fatima, 2 January 2027). */
  | 'workoutsNotKnown'
  /**
   * Fitness and strength stays once the day is over: two phones that know different recorded days would keep overwriting each
   * other. Only a change of what it counts works it out again (`strengthChangeKinds`).
   */
  | 'strengthOfFinishedDay'

const newestUpTo = (day: string, days: readonly string[]): string =>
  days.reduce((newest, other) => (other <= day && other > newest ? other : newest), '')

const typedDays = ({ periodic }: WeeklyScoringData, type: 'weight' | 'waist'): string[] =>
  periodic.filter(({ answerType }) => answerType === type).map(({ answeredOn }) => answeredOn)

// The weight `day` used by its date, whether its number is still here or not. On the same day a typed one wins (H4), so
// a replaced one counts only when it is newer than all others.
const weightStateOn = (day: string, { answers, setupDay }: DayScoringSources, weekly: WeeklyScoringData): 'here' | 'replaced' | 'deleted' => {
  const { healthWeights = [], replacedHealthWeightDays = [], deletedHealthWeightDays = [], justDeleted } = weekly
  const deletedDays = justDeleted?.weightDays ?? []
  // Setup's weight counts as given that day for a day before setup (`setupAnswerInputs`).
  const setup = setupDay === null || answers.profile.weightKg === null ? '' : newestUpTo(day, [setupDay]) || day
  const here = [newestUpTo(day, [...healthWeights.map((weight) => weight.day), ...typedDays(weekly, 'weight')]), setup].sort().at(-1)!
  // A weight gone from the health app looks replaced once a later day has one.
  const replaced = newestUpTo(day, replacedHealthWeightDays.filter((other) => !deletedDays.includes(other)))
  const deleted = newestUpTo(day, deletedDays)
  if (deleted !== '' && deleted >= here && deleted >= replaced) return 'deleted'
  const isReplaced = replaced > here && replaced > newestUpTo(day, deletedHealthWeightDays) && isPeriodicAnswerCurrent('weight', daysBetween(replaced, day))
  return isReplaced ? 'replaced' : 'here'
}

const isWaistDeletedOn = (day: string, weekly: WeeklyScoringData): boolean => {
  const deleted = newestUpTo(day, weekly.justDeleted?.waistDays ?? [])
  return deleted !== '' && deleted >= newestUpTo(day, typedDays(weekly, 'waist'))
}

// Whether the person removed the times of a night the Sleep of `day` counts. The list also knows a check-in that is gone.
const hasClearedNight = (day: string, records: readonly CheckInRecord[], weekly?: WeeklyScoringData | null): boolean => {
  const firstNight = addDays(day, 1 - currentScoringConfig.windows.sleepNights)
  const nights = [...records.filter(({ sleepCleared }) => sleepCleared === true).map((record) => record.day), ...(weekly?.justDeleted?.nights ?? [])]
  return nights.some((night) => night >= firstNight && night <= day)
}

// The areas `result` can't measure because Health returned no steps, or no nights, in the whole period the app reads, so the
// row's stay. Sleep times from the check-in still measure Sleep without a night from Health. Not Sleep when one of its nights
// was cleared: the deletion wins, also when Health is what is missing.
const areasWithoutHealth = (day: string, { health, records, weekly }: Pick<DayScoringSources, 'health' | 'records'> & Partial<Pick<DayScoringSources, 'weekly'>>, result: ScoreResult): PillarId[] => {
  const hasSteps = health?.days.some((entry) => entry.steps !== null) ?? false
  const hasNights = health?.nights.some((night) => night.sessionCount > 0) ?? false
  const isMeasured = (area: PillarId) => result.pillars.some(({ id, measured }) => id === area && measured)
  // Without a progress count steps don't count for this person (core-scoring `countsSteps`): Health is not what is missing.
  const canStepsMeasure = result.pillars.some(({ id, progress }) => id === 'activity' && progress !== null)
  const empty: PillarId[] = [...(hasSteps || !canStepsMeasure ? [] : ['activity' as const]), ...(hasNights || hasClearedNight(day, records, weekly) ? [] : ['sleep' as const])]
  return empty.filter((area) => !isMeasured(area))
}

// Whether a reading that was saved by the end of `day` got another answer or a later day since: the row's Health numbers may
// come from what it was before. One without an answer never gave points, whatever was written to it since.
const hasReadingCorrectedAfter = (day: string, readings: readonly StoredHealthReading[]): boolean => {
  const end = checkInDayEnd(day).getTime()
  return readings.some(
    (reading) =>
      reading.inTargetRange !== null &&
      Date.parse(reading.savedAt) <= end &&
      Date.parse(reading.changedAt ?? reading.savedAt) > end &&
      (reading.inTargetRange !== 'yes' || readingDayFor(reading) > day),
  )
}

/** Whether the new result of an area is lower than the row's. One that can't be measured any more isn't "lower". */
const isLowerThanRow = (area: PillarId, result: ScoreResult, row: PastRowContext['row']): boolean => {
  const stored = row?.pillarFractions[area]
  const fraction = result.pillars.find(({ id, measured }) => id === area && measured)?.fraction ?? null
  return stored !== undefined && fraction !== null && fraction < stored
}

/** What `areasPastDayKeeps` needs to leave a row without Food as it is. */
export type PastRowContext = {
  row?: Pick<ScoreSnapshotRecord, 'pillarFractions'>
  /** Today's check-in day: yesterday does follow the rule. Left out: no day does. */
  today?: string
}

/**
 * The areas a past day that has a row keeps exactly as the row has them ("not measured" too), each with its reasons. All
 * other areas are worked out again. A new reason belongs here. `result`: the day's score without them (`scoreForDay`).
 *
 * A deletion always wins: when the weight or waist the day used was deleted, Body is worked out again, whatever else changed.
 * The same for Sleep when the times of one of its nights were cleared, and for Health numbers when a reading was deleted.
 * Not on a day that is only a guess (`maybeDeletedDays`): there an answer that changed later keeps Health numbers.
 */
export const areasPastDayKeeps = (
  day: string,
  sources: DayScoringSources,
  answerChanges: ScoringAnswerChanges,
  result: ScoreResult,
  { row, today }: PastRowContext = {},
): ReadonlyMap<PillarId, readonly KeptAreaReason[]> => {
  const kept = new Map<PillarId, readonly KeptAreaReason[]>()
  const keep = (area: PillarId, reason: KeptAreaReason) => kept.set(area, [...(kept.get(area) ?? []), reason])
  for (const area of areasKeptOn(day, answerChanges)) keep(area, 'answerChanged')
  for (const area of areasWithoutHealth(day, sources, result)) keep(area, 'healthTypeEmpty')
  if (!countsSteps(sources.answers.profile.wheelchair)) keep('activity', 'stepsNotCounted')
  if (sources.workouts) {
    if (!sources.workouts.read && isLowerThanRow('activity', result, row)) keep('activity', 'workoutsNotKnown')
    if (!sources.weekly?.isStrengthChanged) keep('fitness', 'strengthOfFinishedDay')
  }
  const tobaccoAnsweredOn = sources.tobaccoRow?.answeredOn ?? null
  if (tobaccoAnsweredOn !== null && tobaccoAnsweredOn > day) keep('smokeFree', 'tobaccoAnsweredLater')
  const isYesterday = today !== undefined && day === addDays(today, -1)
  if (row && !isYesterday && row.pillarFractions.food === undefined && isFoodCarriedOn(day, sources.records)) keep('food', 'foodNotCarriedThen')
  const { weekly, readings } = sources
  const isSurelyDeleted = readings?.justDeletedDays?.some((from) => from <= day) ?? false
  const isReadingDeleted = isSurelyDeleted || (readings?.maybeDeletedDays?.includes(day) ?? false)
  if (isSurelyDeleted) kept.delete('healthNumbers')
  if (!result.pillars.some(({ id, measured }) => id === 'healthNumbers' && measured)) {
    if (!isReadingDeleted) keep('healthNumbers', 'noReadingDeleted')
    else if (hasReadingCorrectedAfter(day, readings?.readings ?? [])) keep('healthNumbers', 'readingCorrected')
  }
  if (!weekly) return kept
  const weight = weightStateOn(day, sources, weekly)
  if (weight === 'deleted' || isWaistDeletedOn(day, weekly)) kept.delete('body')
  else if (weight === 'replaced') keep('body', 'weightReplaced')
  return kept
}

/**
 * A past day that has a row, scored again: the areas of `areasPastDayKeeps` stay as the row has them, the others are
 * worked out again. From an older config's row (the trend, row 7) these areas keep that config's
 * fraction: the answer behind them is not stored.
 */
export const scoreAgainForDay = (
  day: string,
  sources: DayScoringSources,
  row: Pick<ScoreSnapshotRecord, 'pillarFractions'>,
  answerChanges: ScoringAnswerChanges,
  today?: string,
): ScoreResult => {
  const result = scoreForDay(day, sources)
  return withStoredAreas(result, row.pillarFractions, new Set(areasPastDayKeeps(day, sources, answerChanges, result, { row, today }).keys()))
}

/**
 * The changes after which Fitness and strength of a finished day is worked out again, once per change: they leave the list
 * when they are followed. TODO(Sulaman): a saved strength day that changed between yes and no gets its own kind here, with
 * the pull request that saves those days. Opening the app, or saving a day for the first time, is never one.
 */
const strengthChangeKinds: ReadonlySet<ScoreChange['kind']> = new Set(['weeklyAnswered'])

/** Whether the change comes from a list that couldn't be read: it may stand for any change, on any day. */
const isUnreadable = ({ day }: ScoreChange): boolean => day === unreadableChangesDay

/**
 * The sources with what was deleted according to `changes`, to score `day` again. A list that can't be read counts as a
 * deletion of what the day used, but only for a row this phone wrote: it could take points from another phone's row that
 * nobody would give back.
 */
export const followDeletions = <Sources extends Pick<DayScoringSources, 'weekly' | 'readings'>>(
  { weekly, readings, ...others }: Sources,
  changes: readonly ScoreChange[],
  day: string,
  isOwnRow: boolean,
) => {
  const certain = changes.filter((change) => !change.isFirstDayGuess)
  const daysOf = (kind: ScoreChange['kind']) =>
    certain.filter((change) => change.kind === kind).flatMap((change) => (!isUnreadable(change) ? [change.day] : isOwnRow ? [day] : []))
  const isStrengthChanged = changes.some((change) => strengthChangeKinds.has(change.kind) && isChangeOnDay(change, day) && (isOwnRow || !isUnreadable(change)))
  // After a first day that is only a guess the deletion is certain.
  const guesses = changes.filter((change) => change.kind === 'readingDeleted' && change.isFirstDayGuess).map((change) => change.day)
  return {
    ...others,
    weekly: weekly && { ...weekly, justDeleted: { weightDays: daysOf('weightDeleted'), waistDays: daysOf('waistDeleted'), nights: daysOf('sleepCleared') }, isStrengthChanged },
    readings: readings && { ...readings, justDeletedDays: [...daysOf('readingDeleted'), ...guesses.map((guess) => addDays(guess, 1))], maybeDeletedDays: guesses },
  }
}

/** The lower bounds a past day must meet. */
export type PastDayBounds = {
  today: string
  /** The onboarding check-in day: no score before the app was set up. */
  onboardingDay: string | null
  /** The Health import floor's day (`floorDayOf`): only days after it are written. */
  floorDay: string | null
}

/**
 * Where past days may be written from, after "Delete my health information" (decision 53). The same rule as
 * `healthImportFloor.ts` for steps: the floor's local day is skipped whole, the next day is the first one that counts.
 * When the floor can't be read (signed in and offline), nothing past is written this time; it is retried later.
 */
export type PastDaysFloor = { canWrite: false } | { canWrite: true; floorDay: string | null }

export const pastDaysFloorFor = (floor: HealthImportFloor): PastDaysFloor =>
  floor.canReadHealth
    ? { canWrite: true, floorDay: floor.healthImportSince === null ? null : toLocalDateKey(new Date(floor.healthImportSince)) }
    : { canWrite: false }

const isWritablePastDay = (day: string, { today, onboardingDay, floorDay }: PastDayBounds): boolean =>
  day < today &&
  day >= addDays(today, -pastDayCount) &&
  (onboardingDay === null || day >= onboardingDay) &&
  (floorDay === null || day > floorDay)

/** Each weekly review row and periodic answer by key: the first day it counts on, and its last save. */
export type WeeklyAnswerSaves = ReadonlyMap<string, { from: string; savedAt: string }>

/** A week's answers count from its review day (`weeklyScoringSources`). */
export const weekCountsFrom = (weekStart: string): string => addDays(weekStart, 6)

/**
 * A week's answers count from its review day, a periodic answer from the day
 * it was answered. Deleted weights and waists are on the stored list (`scoreSnapshots.changes`).
 */
export const weeklyAnswerSaves = ({ weeks, periodic }: WeeklyScoringData): WeeklyAnswerSaves =>
  new Map([
    ...weeks.map((week) => [`week:${week.weekStart}`, { from: weekCountsFrom(week.weekStart), savedAt: week.updatedAt }] as const),
    ...periodic.map((answer) => [`periodic:${answer.id}`, { from: answer.answeredOn, savedAt: answer.updatedAt }] as const),
  ])

/** The past days a change dated `from` counts on: from it to yesterday, at most `pastDayCount` days back. */
export const pastDaysFrom = (from: string, today: string): string[] => {
  const windowStart = addDays(today, -pastDayCount)
  const days: string[] = []
  for (let day = from < windowStart ? windowStart : from; day < today; day = addDays(day, 1)) days.push(day)
  return days
}

/**
 * The past days to score again after weekly review answers changed (saved, pulled or removed): from the first day a
 * changed answer counts on to yesterday, at most `pastDayCount` days back. The writer's bounds still apply.
 */
export const daysAfterWeeklyChanges = (before: WeeklyAnswerSaves, after: WeeklyAnswerSaves, today: string): string[] => {
  const days = new Set<string>()
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const was = before.get(key)
    const now = after.get(key)
    if (was?.savedAt === now?.savedAt && was?.from === now?.from) continue
    // The earliest day it counted on, before or after the change.
    const from = [was?.from, now?.from].filter((day): day is string => day !== undefined).sort()[0]!
    for (const day of pastDaysFrom(from, today)) days.add(day)
  }
  return [...days].sort()
}

/** Past days to score again, once each, oldest first, within the bounds. */
export const pastDaysToRewrite = (days: Iterable<string>, bounds: PastDayBounds): string[] =>
  [...new Set(days)].filter((day) => isWritablePastDay(day, bounds)).sort()

/** What `saveShown` needs besides the score. */
export type ShownScoreContext = {
  /** Health as the score had it. */
  health: HealthCoverageReport | null
  /** The check-ins the score comes from. */
  records: readonly CheckInRecord[]
  /** The changes the score follows, still stored at the start of the pass (`keepStoredChanges`). */
  changes: readonly ScoreChange[]
  /** True while the weekly answers load, or are read again: a number is saved, a missing one means nothing yet. */
  isStillLoading: boolean
  /** Asked just before the write: false once the score is out of date. */
  isStillCurrent: () => boolean
}

/** The writer's view of the `score_snapshots` repository. */
export type ScoreSnapshotStore = {
  /** Saves a past day's row from a score; nothing for a null score or an unchanged row (see `saveScoreSnapshot`), or after an erase (`guard`, RF-131). `refused`, as for the two below: without a valid health agreement nothing is written (RF-250). */
  save: (day: string, result: ScoreResult, options?: HealthEraseGuard & Pick<SaveScoreSnapshotOptions, 'onlyExisting'>) => Promise<SaveScoreSnapshotOutcome>
  /**
   * Today's score as Home shows it: the row, and whether there is a number, for `latestRow` on the next start. Without a
   * number the row goes, except before the first full pull, or when only Health data is missing and nothing the day may have
   * used was deleted. Null: `isStillCurrent` was false, nothing was written.
   */
  saveShown: (day: string, result: ScoreResult, context: ShownScoreContext, guard?: HealthEraseGuard) => Promise<ShownScoreOutcome | null>
  /**
   * Removes a past day's row: scored again, it has no number any more. Another phone's row stays, unless a deletion in
   * `changes` covers the day. Only after `pastDaysFloor` allowed writing.
   */
  remove: (day: string, changes: readonly ScoreChange[], guard?: HealthEraseGuard) => Promise<RemoveScoreSnapshotOutcome>
  /** The live row of a day, or null. */
  rowFor: (day: string) => Promise<ScoreSnapshotRecord | null>
  /** Whether this phone wrote the row last. */
  isOwnRow: (row: Pick<ScoreSnapshotRecord, 'id'>) => Promise<boolean>
  /**
   * The latest live row on or before `onOrBefore`, or null: the last stored score Home shows at once on a cold start,
   * before the check-ins and Health are read (build spec 3.4, RF-119). Null too when the score last had no number
   * (`saveShown`): the old number must not come back for a moment.
   */
  latestRow: (onOrBefore: string) => Promise<ScoreSnapshotRecord | null>
  /** The stored scores by day, from `fromDay` to `toDay`, each as it was stored under its own scoring config (Progress, past weeks). */
  scoresBetween: (fromDay: string, toDay: string) => Promise<ReadonlyMap<string, PastScore>>
  /** The earliest day with a live row, or null: one input of Home's baseline day 1 (`baselineStartDayFor`). */
  earliestDay: () => Promise<string | null>
  /**
   * The local day of the Health import floor stored on this phone, or null before any erase: the other input. Read from
   * the phone only, no network, so it works offline.
   */
  eraseFloorDay: () => Promise<string | null>
  /**
   * Whether this phone has finished its first full pull (true with nothing to pull: signed out, phone-only). Until then
   * Home's baseline start waits (RF-113 14): the onboarding day is phone-only, so on a reinstall it is today.
   */
  hasFinishedFirstPull: () => Promise<boolean>
  /** Calls the listener once the first full pull has finished. Returns an unsubscribe. */
  onFirstPullFinished: (listener: () => void) => () => void
  /** Asks for a sync pass now, not at the next retry (Progress, "Try again"). Never blocks and never throws. */
  requestFirstPull: () => void
  /** Where past days may be written from (the Health import floor), or not yet (before the first full pull). */
  pastDaysFloor: () => Promise<PastDaysFloor>
  /**
   * Notes the answers the score is worked out from on `day`, and returns the day each last changed (RF-219). Called with
   * every score, so a change gets the day it was made, and before any past day is written. Before the first full pull it
   * notes nothing and returns none: this phone's answers may be older than the account's. Null: the health agreement doesn't
   * count, so no past day may be scored now (RF-250).
   */
  noteAnswers: (day: string, sources: ScoringAnswerSources, guard?: HealthEraseGuard) => Promise<ScoringAnswerChanges | null>
  /** Those of `seen` that past days still have to follow. */
  keepStoredChanges: (seen: readonly ScoreChange[]) => Promise<readonly ScoreChange[]>
  /**
   * The cleared nights on the list that a score of `day` from the check-ins `records` can follow: not one that is stored
   * but isn't in `records` yet, which the next score follows. `cleared`: those whose night has no times again since.
   */
  clearedNights: (
    day: string,
    records: readonly CheckInRecord[],
    loadRecords: (dateKeys: readonly string[]) => Promise<CheckInRecord[]>,
  ) => Promise<{ changes: readonly ScoreChange[]; cleared: readonly ScoreChange[] }>
  /**
   * The past days on the list whose check-in was answered (RF-243). Read before the stored check-ins they are scored from, and
   * after every answer still being saved.
   */
  answeredDays: () => Promise<readonly ScoreChange[]>
  /** Takes the followed changes off the list, once the past days and today are written. */
  clearChanges: (followed: readonly ScoreChange[]) => Promise<void>
  /**
   * Whether `weekly` was read before the one-time copy of the setup answers, which is done now: the setup weight and close
   * people may have left the setup answers, and aren't in `weekly` yet. It is read again right after the copy.
   */
  isBehindSetupCopy: (weekly: WeeklyScoringData | null) => Promise<boolean>
  /** Whether a deleted weight is still on the list. */
  isWeightDeletionWaiting: () => Promise<boolean>
}

export type ScoreSnapshotStoreDependencies = {
  now: () => Date
  newId: () => string
  deviceId?: string
  /** After a save that queued a change (the app asks for a sync pass). */
  onSaved?: () => void
  /** The Health import floor (appSync's `healthImportFloor`). Left out: no erase has happened (tests, phone-only). */
  readHealthImportFloor?: () => Promise<HealthImportFloor>
  /**
   * Whether this phone has finished its first full pull (appSync's `hasFinishedFirstPull`). Until then another phone's
   * rows for these days may not be here yet, and a past day written now would replace one scored from more data
   * (RF-113 2). Left out: nothing to pull (tests, phone-only).
   */
  hasFinishedFirstPull?: () => Promise<boolean>
  /** The Health import floor stored on this phone (appSync's `storedHealthImportSince`), ISO time or null. No network. */
  readStoredHealthImportSince?: () => Promise<string | null>
  /** appSync's `onFirstPullFinished`. Left out: nothing to pull. */
  onFirstPullFinished?: (listener: () => void) => () => void
  /** Starts a sync pass. Left out: nothing to pull. */
  requestFirstPull?: () => void
  /** platform-storage `isScoreNumberGone`. Left out: not remembered (tests). */
  isScoreNumberGone?: () => Promise<boolean>
  /** Whether the one-time copy of the setup answers is done (`setupAnswersCopiedKey`). Left out: not known (tests). */
  isSetupCopied?: () => Promise<boolean>
  /** The stored list of changes past days still have to follow (platform-storage scoreChanges.ts). Left out: always empty (tests). */
  scoreChanges?: {
    read: () => Promise<readonly ScoreChange[]>
    keepStored: (seen: readonly ScoreChange[]) => Promise<readonly ScoreChange[]>
    clear: (followed: readonly ScoreChange[]) => Promise<void>
  }
  /** platform-storage `noteScoringAnswers` on the phone's database. Left out: no change is seen (tests). */
  noteScoringAnswers?: (answers: ScoringAnswerValues, options: NoteScoringAnswersOptions) => Promise<ScoringAnswerChanges | null>
}

export const createScoreSnapshotStore = (
  repository: ScoreSnapshotRepository,
  {
    now,
    newId,
    deviceId,
    onSaved,
    readHealthImportFloor,
    hasFinishedFirstPull,
    readStoredHealthImportSince,
    onFirstPullFinished,
    requestFirstPull,
    isScoreNumberGone,
    noteScoringAnswers,
    scoreChanges,
    isSetupCopied,
  }: ScoreSnapshotStoreDependencies,
): ScoreSnapshotStore => {
  const isFirstPullFinished = async () => (hasFinishedFirstPull ? hasFinishedFirstPull() : true)
  // For what must not happen too early: a flag that can't be read counts as not finished.
  const isFirstPullKnownFinished = () => isFirstPullFinished().catch(() => false)
  const rowFor = async (day: string) => (await repository.listScoreSnapshots(day, day))[0] ?? null
  // Whether the row of a day without a number may go: this phone has all the data, and it isn't only Health that is missing.
  const canRemoveShown = async (day: string, result: ScoreResult, { health, records, changes }: ShownScoreContext) => {
    if (!(await isFirstPullKnownFinished())) return false
    if (isDeletionOnDay(changes, day)) return true
    const row = await rowFor(day)
    if (!row) return true
    return withStoredAreas(result, row.pillarFractions, new Set(areasWithoutHealth(day, { health, records }, result))).score === null
  }
  return {
    save: async (day, result, options) => {
      const outcome = await repository.saveScoreSnapshot(day, toScoreSnapshotInput(result), { updatedAt: now().toISOString(), newId, deviceId, ...options })
      if (outcome === 'stored' || outcome === 'updated') onSaved?.()
      return outcome
    },
    saveShown: async (day, result, context, guard) => {
      const canRemove = result.score === null && !context.isStillLoading && (await canRemoveShown(day, result, context))
      if (!context.isStillCurrent()) return null
      const outcome = await repository.saveShownScore(day, toScoreSnapshotInput(result), {
        updatedAt: now().toISOString(),
        newId,
        deviceId,
        changes: context.changes,
        canRemove,
        isStillLoading: context.isStillLoading,
        ...guard,
      })
      if (outcome === 'stored' || outcome === 'updated' || outcome === 'removed') onSaved?.()
      return outcome
    },
    remove: async (day, changes, guard) => {
      const outcome = await repository.removeScoreSnapshot(day, { updatedAt: now().toISOString(), deviceId, changes, canRemove: true, ...guard })
      if (outcome === 'removed') onSaved?.()
      return outcome
    },
    rowFor,
    isOwnRow: async ({ id }) => deviceId !== undefined && (await repository.getSyncRecords([id])).get(id)?.deviceId === deviceId,
    latestRow: async (onOrBefore) => ((await isScoreNumberGone?.()) ? null : repository.latestScoreSnapshot(onOrBefore)),
    scoresBetween: async (fromDay, toDay) => new Map((await repository.listScoreSnapshots(fromDay, toDay)).map(({ day, score, configVersion, pillarFractions }) => [day, { score, configVersion, pillarFractions }])),
    earliestDay: () => repository.earliestSnapshotDay(),
    eraseFloorDay: async () => {
      const since = readStoredHealthImportSince ? await readStoredHealthImportSince() : null
      return since === null ? null : toLocalDateKey(new Date(since))
    },
    hasFinishedFirstPull: isFirstPullFinished,
    onFirstPullFinished: (listener) => onFirstPullFinished?.(listener) ?? (() => undefined),
    requestFirstPull: () => requestFirstPull?.(),
    pastDaysFloor: async () => {
      try {
        if (!(await isFirstPullFinished())) return { canWrite: false }
        if (!readHealthImportFloor) return { canWrite: true, floorDay: null }
        return pastDaysFloorFor(await readHealthImportFloor())
      } catch {
        return { canWrite: false }
      }
    },
    noteAnswers: async (day, sources, guard) =>
      noteScoringAnswers && (await isFirstPullKnownFinished()) ? noteScoringAnswers(scoringAnswerValues(sources), { day, ...guard }) : {},
    keepStoredChanges: async (seen) => scoreChanges?.keepStored(seen) ?? [],
    clearedNights: async (day, records, loadRecords) => {
      const listed = ((await scoreChanges?.read()) ?? []).filter((change) => change.kind === 'sleepCleared' && change.day <= day)
      if (listed.length === 0) return { changes: [], cleared: [] }
      // After the list, so a night on it is also in these.
      const stored = await loadRecords(listed.map((change) => change.day))
      const timesIn = (from: readonly CheckInRecord[], night: string) => {
        const { sleepStart = null, sleepEnd = null } = from.find((record) => record.day === night) ?? {}
        return { sleepStart, sleepEnd }
      }
      // `records` holds these days only; no score of the last 7 days counts an earlier night.
      const firstDay = checkInHistoryFor(day)[0]!
      const changes = listed.filter(({ day: night }) => {
        const now = timesIn(stored, night)
        const then = timesIn(records, night)
        return night < firstDay || (now.sleepStart === then.sleepStart && now.sleepEnd === then.sleepEnd)
      })
      const hasTimes = (night: string) => Object.values(timesIn(stored, night)).some((time) => time !== null)
      return { changes, cleared: changes.filter((change) => !hasTimes(change.day)) }
    },
    answeredDays: async () => ((await scoreChanges?.read()) ?? []).filter(({ kind }) => kind === 'checkInAnswered'),
    clearChanges: async (followed) => scoreChanges?.clear(followed),
    isBehindSetupCopy: async (weekly) => weekly?.isSetupCopied === false && ((await isSetupCopied?.()) ?? false),
    isWeightDeletionWaiting: async () => ((await scoreChanges?.read()) ?? []).some(({ kind }) => kind === 'weightDeleted'),
  }
}

/** The past days with a row that `changes` count on, at most `pastDayCount` days back. Of a list that can't be read: only this phone's rows. */
export const daysToFollow = async (store: ScoreSnapshotStore, changes: readonly ScoreChange[], today: string): Promise<string[]> => {
  const days = new Set<string>()
  for (const change of changes) {
    for (const day of pastDaysFrom(change.day, today)) {
      if (days.has(day) || !isChangeOnDay(change, day)) continue
      const row = await store.rowFor(day)
      if (row && (!isUnreadable(change) || (await store.isOwnRow(row)))) days.add(day)
    }
  }
  return [...days].sort()
}

/**
 * Writes past days that have a row: each is scored again (`scoreAgainForDay`) and saved, or its row removed when it has no
 * number any more. A day without a row stays empty, and a row from another scoring config stays as it is (scoring spec 10:
 * old snapshots keep their version; the trend recalculates them in memory and stores nothing).
 * `loadRecords` reads the check-ins for the given days. Returns the days that were scored, or null when the health agreement
 * stopped counting (RF-250): the rest wasn't written, and all of it has to be done again after a "yes".
 */
export const writePastScoreSnapshots = async (
  store: ScoreSnapshotStore,
  days: readonly string[],
  { loadRecords, sources, answerChanges, today, changes = [], guard, isStillCurrent = () => true, configVersion = currentScoringConfig.version }: {
    loadRecords: (dateKeys: readonly string[]) => Promise<CheckInRecord[]>
    sources: Omit<DayScoringSources, 'records'>
    /** From `noteAnswers`, with the same sources. */
    answerChanges: ScoringAnswerChanges
    /** Today's check-in day (`PastRowContext`). */
    today?: string
    /** The changes to follow (`keepStoredChanges`), already in `sources`. */
    changes?: readonly ScoreChange[]
    /** The erase count read before `sources`: after an erase no day is written from them (RF-131). */
    guard?: HealthEraseGuard
    /** Asked before each day: false once `sources` are out of date, and no more days are written. */
    isStillCurrent?: () => boolean
    configVersion?: string
  },
): Promise<string[] | null> => {
  if (days.length === 0) return []
  const first = checkInHistoryFor(days[0]!)[0]!
  const last = days.at(-1)!
  const keys: string[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) keys.push(day)
  const records = await loadRecords(keys)
  const written: string[] = []
  for (const day of days) {
    const row = await store.rowFor(day)
    if (!row || row.configVersion !== configVersion) continue
    const followed = followDeletions(sources, changes, day, await store.isOwnRow(row))
    if (!isStillCurrent()) break
    const result = scoreAgainForDay(day, { ...followed, records }, row, answerChanges, today)
    const outcome = result.score === null ? await store.remove(day, changes, guard) : await store.save(day, result, { ...guard, onlyExisting: true })
    if (outcome === 'refused') return null
    if (outcome !== 'noRow') written.push(day)
  }
  return written
}
