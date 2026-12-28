import { calculateScore, checkInDayFor, currentScoringConfig, isPeriodicAnswerCurrent, measuredPillars, readingDayFor, type MeasuredPillar, type PillarId, type ScoreResult, type StoredHealthReading } from '@tothe100/core-scoring'
import { toLocalDateKey, type HealthCoverageReport } from '@tothe100/platform-health'
import type {
  CheckInRecord,
  HealthEmptyLoads,
  NoteScoringAnswersOptions,
  PillarFractions,
  SaveScoreSnapshotOutcome,
  ScoreSnapshotInput,
  ScoreSnapshotRecord,
  ScoreSnapshotRepository,
  ScoringAnswerChanges,
  ScoringAnswerValues,
} from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays, dateOf } from './checkInAnswers'
import { checkInHistoryFor, checkInScoringInputFor } from './checkInScore'
import { daysBetween } from './homeState'
import type { OnboardingAnswers } from './onboardingAnswers'
import type { ScoringQuitPlan, TobaccoRowValues } from './quitPlan'
import type { ReadingsForScore } from './savedReadings'
import { areasKeptOn, scoringAnswerValues, withStoredAreas, type ScoringAnswerSources } from './scoringAnswers'
import { weeklyScoringSources, type DeletedMeasures, type WeeklyScoringData } from './weeklyReviewScore'
import type { HealthEraseGuard } from './weeklyReviewStore'

// The writer of the daily score (RF-23 PR C; docs/architecture/rf-23-score-snapshots-plan.md section 3 and Hirao's Q3).
// Read by the Home trend and What changed (scoreTrend.ts); Past weekly reviews read them next.
// - Today's row is saved after every recalculation (useCheckInState), from the score Home shows.
// - On each load, the days of the last 7 with no live row are backfilled, and yesterday is rewritten (Health that
//   arrived late for it, Hirao's #420 review); never before the onboarding day, never on or before the Health import
//   floor's day (an erased day is not rescored from what is left).
// - An answer saved for a past day rewrites that day's row, but never a row from an older scoring config. So does a
//   change to the weekly review answers (a review filed late for a finished week): the days that count them (RF-113 1).
// - A changed answer without a date (birth year, sex, height, wheelchair, alcohol, tobacco, the quit plan) counts from the
//   day it is given: a day before it keeps the areas it decides (RF-219, scoringAnswers.ts).
// - A past day keeps Body when its weight from the health app was only replaced by a newer one, and loses it when the
//   weight was deleted (RF-234). `areasPastDayKeeps` has both rules. Two exceptions: a setup weight not copied
//   to the account yet counts as a changed answer when it is deleted (RF-219), and the app closing too early (RF-236).
// - A health reading counts on a past day only if it was measured and saved by that day (scoring spec 6.5), so one saved
//   today with last week's date changes no earlier score. One from another phone that arrives late marks the days it
//   counted on (`daysAfterNewReadings`).
// - Past days wait for this phone's first full pull when signed in (RF-113 2), and are not written while Health is
//   connected but returned nothing (RF-113 3), until that has held for 3 loads over at least 2 days (RF-113 12).

/** How far back the backfill goes (Hirao, Q3). */
export const backfillDayCount = 7

/**
 * The pillars a score measured, as a snapshot stores them: measured, with a fraction. The Home trend and `scoreMoves` use
 * the same set (core-scoring's `measuredPillars`, the one source).
 */
export const measuredPillarsOf = (result: ScoreResult): MeasuredPillar[] => measuredPillars(result.pillars)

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
 * quit plan are used at their current value, not as they were on that day. For a day with a row, `scoreAgainForDay` then
 * keeps the areas of `areasPastDayKeeps`; a day with no row uses today's answers. On the last day of a year the age is counted at the day's end, which is already the
 * next year, so a backfilled 31 December can be one year older than the live score was that evening.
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
    weekly: sources.weekly ? weeklyScoringSources(sources.weekly, day, sources.answers.profile.heightCm) : undefined,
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

/**
 * The areas a past day that has a row keeps exactly as the row has them ("not measured" too), each with its reasons. All
 * other areas are worked out again. A new reason belongs here.
 *
 * A deletion always wins: when the weight or waist the day used was deleted, Body is worked out again, whatever else changed.
 */
export const areasPastDayKeeps = (day: string, sources: DayScoringSources, answerChanges: ScoringAnswerChanges): ReadonlyMap<PillarId, readonly KeptAreaReason[]> => {
  const kept = new Map<PillarId, readonly KeptAreaReason[]>([...areasKeptOn(day, answerChanges)].map((area) => [area, ['answerChanged']]))
  const { weekly } = sources
  if (!weekly) return kept
  const weight = weightStateOn(day, sources, weekly)
  if (weight === 'deleted' || isWaistDeletedOn(day, weekly)) kept.delete('body')
  else if (weight === 'replaced') kept.set('body', [...(kept.get('body') ?? []), 'weightReplaced'])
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
): ScoreResult => withStoredAreas(scoreForDay(day, sources), row.pillarFractions, new Set(areasPastDayKeeps(day, sources, answerChanges).keys()))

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
  day >= addDays(today, -backfillDayCount) &&
  (onboardingDay === null || day >= onboardingDay) &&
  (floorDay === null || day > floorDay)

/**
 * The missed days to backfill, oldest first: the last `backfillDayCount` days with no live row (a failed backfill, a gap
 * or a tombstone is filled on a later load), within the bounds, never today (the live score writes today).
 */
export const daysToBackfill = (storedDays: ReadonlySet<string>, bounds: PastDayBounds): string[] => {
  const days: string[] = []
  for (let back = backfillDayCount; back >= 1; back -= 1) {
    const day = addDays(bounds.today, -back)
    if (!storedDays.has(day) && isWritablePastDay(day, bounds)) days.push(day)
  }
  return days
}

/**
 * Health is connected but the import returned nothing: the read failed, or no steps and no sleep at all in 30 days
 * (permission denied, or not yet granted). Past days scored now would be stored without steps and sleep, so they wait
 * for a later load (RF-113 3).
 */
export const isHealthMissing = (mayReadHealth: boolean, health: HealthCoverageReport | null): boolean =>
  mayReadHealth &&
  (health === null || (health.days.every((entry) => entry.steps === null) && health.nights.every((night) => night.sessionCount === 0)))

/**
 * How long past days wait while Health is connected but empty (RF-113 12, Hirao's #459 review): after this many loads
 * in a row with Health empty, on at least 2 different check-in days, they are written anyway. A
 * person with truly no steps or sleep (no phone in the pocket, no watch) still gets missed days filled, and answered
 * past days, held only in memory, are not lost when the app closes. Counted on the phone so a restart keeps it.
 */
export const healthEmptyLoadCount = 3

/** Whether the empty-Health loads so far are enough to write past days anyway (RF-113 12): 2 days once they differ. */
export const isHealthWaitOver = (count: HealthEmptyLoads | null): boolean =>
  count !== null && count.loads >= healthEmptyLoadCount && count.firstDay !== count.lastDay

/** Each weekly review row and periodic answer by key: the first day it counts on, and its last save. */
export type WeeklyAnswerSaves = ReadonlyMap<string, { from: string; savedAt: string }>

/**
 * A week's answers count from its review day (`weekStart` + 6, `weeklyScoringSources`), a periodic answer from the day
 * it was answered. A weight deleted in our app changes the days from its own on.
 */
export const weeklyAnswerSaves = ({ weeks, periodic, deletedHealthWeightDays = [] }: WeeklyScoringData): WeeklyAnswerSaves =>
  new Map([
    ...weeks.map((week) => [`week:${week.weekStart}`, { from: addDays(week.weekStart, 6), savedAt: week.updatedAt }] as const),
    ...periodic.map((answer) => [`periodic:${answer.id}`, { from: answer.answeredOn, savedAt: answer.updatedAt }] as const),
    ...deletedHealthWeightDays.map((day) => [`weightDeleted:${day}`, { from: day, savedAt: '' }] as const),
  ])

/** The weights and waists deleted between two reads. One corrected, or saved again for its day, isn't deleted. */
export const deletedMeasuresBetween = (before: WeeklyScoringData, after: WeeklyScoringData): DeletedMeasures => {
  const missing = (was: readonly string[], now: readonly string[]) => was.filter((day) => !now.includes(day))
  return {
    weightDays: [
      ...missing(typedDays(before, 'weight'), typedDays(after, 'weight')),
      ...missing(after.deletedHealthWeightDays ?? [], before.deletedHealthWeightDays ?? []),
    ],
    waistDays: missing(typedDays(before, 'waist'), typedDays(after, 'waist')),
  }
}

/** The past days a change dated `from` counts on: from it to yesterday, at most `backfillDayCount` days back. */
export const pastDaysFrom = (from: string, today: string): string[] => {
  const windowStart = addDays(today, -backfillDayCount)
  const days: string[] = []
  for (let day = from < windowStart ? windowStart : from; day < today; day = addDays(day, 1)) days.push(day)
  return days
}

/**
 * The past days to score again after weekly review answers changed (saved, pulled or removed): from the first day a
 * changed answer counts on to yesterday, at most `backfillDayCount` days back. The writer's bounds still apply.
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

/**
 * The past days a reading that wasn't here before counts on: from the day it was both measured and saved, to yesterday,
 * at most `backfillDayCount` days back. None for a reading saved today, only for one that arrived late from another phone.
 */
export const daysAfterNewReadings = (before: readonly StoredHealthReading[], after: readonly StoredHealthReading[], today: string): string[] => {
  const known = new Set(before.map(({ id }) => id))
  const windowStart = addDays(today, -backfillDayCount)
  const days = new Set<string>()
  for (const reading of after) {
    if (known.has(reading.id)) continue
    const from = [readingDayFor(reading), checkInDayFor(new Date(reading.savedAt)), windowStart].sort().at(-1)!
    for (let day = from; day < today; day = addDays(day, 1)) days.add(day)
  }
  return [...days].sort()
}

/** Past days to score again (answered, missed, yesterday), once each, oldest first, within the bounds. */
export const pastDaysToRewrite = (days: Iterable<string>, bounds: PastDayBounds): string[] =>
  [...new Set(days)].filter((day) => isWritablePastDay(day, bounds)).sort()

/** The writer's view of the `score_snapshots` repository. */
export type ScoreSnapshotStore = {
  /** Saves the day's row from a score; nothing for a null score or an unchanged row (see `saveScoreSnapshot`), or after an erase (`guard`, RF-131). */
  save: (day: string, result: ScoreResult, guard?: HealthEraseGuard) => Promise<SaveScoreSnapshotOutcome>
  /** The live row of a day, or null. */
  rowFor: (day: string) => Promise<ScoreSnapshotRecord | null>
  /**
   * The latest live row on or before `onOrBefore`, or null: the last stored score Home shows at once on a cold start,
   * before the check-ins and Health are read (build spec 3.4, RF-119). Null too when the score last had no number
   * (`noteShownNumber`): the old number must not come back for a moment.
   */
  latestRow: (onOrBefore: string) => Promise<ScoreSnapshotRecord | null>
  /** Remembers whether today's score has a number, for `latestRow` on the next start. A day without one writes no row. */
  noteShownNumber: (hasNumber: boolean, guard?: HealthEraseGuard) => Promise<void>
  /** Days from `fromDay` to `toDay` with a live row. */
  storedDays: (fromDay: string, toDay: string) => Promise<Set<string>>
  /** The stored scores by day, from `fromDay` to `toDay`, each as it was stored under its own scoring config (Progress, past weeks). */
  scoresBetween: (fromDay: string, toDay: string) => Promise<ReadonlyMap<string, number>>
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
   * Counts a load where Health is connected but returned nothing, on its check-in day, and says whether past days may
   * be written anyway (`isHealthWaitOver`, RF-113 12). Call once per load.
   */
  noteHealthEmptyLoad: (day: string) => Promise<boolean>
  /** Health returned data: the empty-load count starts again. */
  clearHealthEmptyLoads: () => Promise<void>
  /**
   * Notes the answers the score is worked out from on `day`, and returns the day each last changed (RF-219). Called with
   * every score, so a change gets the day it was made, and before any past day is written.
   */
  noteAnswers: (day: string, sources: ScoringAnswerSources, guard?: HealthEraseGuard) => Promise<ScoringAnswerChanges>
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
  /**
   * The empty-Health load count (`createHealthEmptyLoadCount`), built once for the app and shared by every store: the
   * app opens a new store on each load (RF-113 12). Left out: kept in memory for this store only (tests).
   */
  healthEmptyLoads?: HealthEmptyLoadCount
  /** platform-storage `noteScoreNumber` and `isScoreNumberGone`. Left out: not remembered (tests). */
  scoreNumber?: { note: (hasNumber: boolean, guard?: HealthEraseGuard) => Promise<void>; isGone: () => Promise<boolean> }
  /** platform-storage `noteScoringAnswers` on the phone's database. Left out: no change is seen (tests). */
  noteScoringAnswers?: (answers: ScoringAnswerValues, options: NoteScoringAnswersOptions) => Promise<ScoringAnswerChanges>
}

/** The empty-Health load count as the score writer uses it (RF-113 12). */
export type HealthEmptyLoadCount = { record: (day: string) => Promise<HealthEmptyLoads>; clear: () => Promise<void> }

/**
 * The empty-Health load count over the phone's stored one (platform-storage `healthEmptyLoads.ts`, which survives a
 * restart). Build it once and pass the same object to every `createScoreSnapshotStore`: it remembers a clear that
 * failed after a load with Health data and clears again before the next empty load is counted, so that load starts
 * from 1, never from the old count (Hirao's #466 review, note 3). The memory is lost on a restart: accepted, as nothing
 * can be stored while storage fails. If the second clear fails too, nothing is counted and the error reaches the
 * writer, which keeps the past days waiting.
 */
export const createHealthEmptyLoadCount = (stored: HealthEmptyLoadCount): HealthEmptyLoadCount => {
  let isClearPending = false
  return {
    record: async (day) => {
      if (isClearPending) await stored.clear()
      isClearPending = false
      return stored.record(day)
    },
    clear: async () => {
      isClearPending = true
      await stored.clear()
      isClearPending = false
    },
  }
}

const memoryHealthEmptyLoads = (): HealthEmptyLoadCount => {
  let count: HealthEmptyLoads | null = null
  return {
    record: async (day) => {
      count = count
        ? { loads: count.loads + 1, firstDay: day < count.firstDay ? day : count.firstDay, lastDay: day > count.lastDay ? day : count.lastDay }
        : { loads: 1, firstDay: day, lastDay: day }
      return count
    },
    clear: async () => {
      count = null
    },
  }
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
    healthEmptyLoads = memoryHealthEmptyLoads(),
    scoreNumber,
    noteScoringAnswers,
  }: ScoreSnapshotStoreDependencies,
): ScoreSnapshotStore => ({
  save: async (day, result, guard) => {
    const outcome = await repository.saveScoreSnapshot(day, toScoreSnapshotInput(result), { updatedAt: now().toISOString(), newId, deviceId, ...guard })
    if (outcome === 'stored' || outcome === 'updated') onSaved?.()
    return outcome
  },
  rowFor: async (day) => (await repository.listScoreSnapshots(day, day))[0] ?? null,
  latestRow: async (onOrBefore) => ((await scoreNumber?.isGone()) ? null : repository.latestScoreSnapshot(onOrBefore)),
  noteShownNumber: async (hasNumber, guard) => scoreNumber?.note(hasNumber, guard),
  storedDays: async (fromDay, toDay) => new Set((await repository.listScoreSnapshots(fromDay, toDay)).map((row) => row.day)),
  scoresBetween: async (fromDay, toDay) => new Map((await repository.listScoreSnapshots(fromDay, toDay)).map((row) => [row.day, row.score])),
  earliestDay: () => repository.earliestSnapshotDay(),
  eraseFloorDay: async () => {
    const since = readStoredHealthImportSince ? await readStoredHealthImportSince() : null
    return since === null ? null : toLocalDateKey(new Date(since))
  },
  hasFinishedFirstPull: async () => (hasFinishedFirstPull ? hasFinishedFirstPull() : true),
  onFirstPullFinished: (listener) => onFirstPullFinished?.(listener) ?? (() => undefined),
  requestFirstPull: () => requestFirstPull?.(),
  pastDaysFloor: async () => {
    try {
      if (hasFinishedFirstPull && !(await hasFinishedFirstPull())) return { canWrite: false }
      if (!readHealthImportFloor) return { canWrite: true, floorDay: null }
      return pastDaysFloorFor(await readHealthImportFloor())
    } catch {
      return { canWrite: false }
    }
  },
  noteHealthEmptyLoad: async (day) => isHealthWaitOver(await healthEmptyLoads.record(day)),
  clearHealthEmptyLoads: () => healthEmptyLoads.clear(),
  noteAnswers: async (day, sources, guard) => (noteScoringAnswers ? noteScoringAnswers(scoringAnswerValues(sources), { day, ...guard }) : {}),
})

/**
 * Writes past days: each is scored with `scoreForDay` and saved, except a day whose row is from another scoring config
 * (scoring spec 10: old snapshots keep their version; the trend recalculates them in memory and stores nothing).
 * A day that has a row keeps the areas of `areasPastDayKeeps`.
 * `loadRecords` reads the check-ins for the given days. Returns the days that were scored.
 */
export const writePastScoreSnapshots = async (
  store: ScoreSnapshotStore,
  days: readonly string[],
  { loadRecords, sources, answerChanges, guard, isStillCurrent = () => true, configVersion = currentScoringConfig.version }: {
    loadRecords: (dateKeys: readonly string[]) => Promise<CheckInRecord[]>
    sources: Omit<DayScoringSources, 'records'>
    /** From `noteAnswers`, with the same sources. */
    answerChanges: ScoringAnswerChanges
    /** The erase count read before `sources`: after an erase no day is written from them (RF-131). */
    guard?: HealthEraseGuard
    /** Asked before each day: false once `sources` are out of date, and no more days are written. */
    isStillCurrent?: () => boolean
    configVersion?: string
  },
): Promise<string[]> => {
  if (days.length === 0) return []
  const first = checkInHistoryFor(days[0]!)[0]!
  const last = days.at(-1)!
  const keys: string[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) keys.push(day)
  const records = await loadRecords(keys)
  const written: string[] = []
  for (const day of days) {
    const existing = await store.rowFor(day)
    if (!isStillCurrent()) break
    if (existing && existing.configVersion !== configVersion) continue
    const daySources = { ...sources, records }
    await store.save(day, existing ? scoreAgainForDay(day, daySources, existing, answerChanges) : scoreForDay(day, daySources), guard)
    written.push(day)
  }
  return written
}
