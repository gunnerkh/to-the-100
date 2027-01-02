import type { ScoreResult } from '@tothe100/core-scoring'
import type { CheckInRecord, ScoreChange } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import type { CheckInStore } from './checkInStore'
import type { ReadingsForScore } from './savedReadings'
import {
  daysAfterWeeklyChanges,
  daysToFollow,
  pastDaysFrom,
  pastDaysToRewrite,
  weeklyAnswerSaves,
  writePastScoreSnapshots,
  type DayScoringSources,
  type ScoreSnapshotStore,
  type WeeklyAnswerSaves,
} from './scoreSnapshots'
import type { WeeklyRecalculationCache } from './scoreTrend'
import { logStorageFailure } from './storageFailureLog'
import type { HealthEraseGuard } from './weeklyReviewStore'
import { readWeekly, type WeeklyRead } from './weeklyScoreRead'

// Weekly answers that changed without being given on this phone, and the past days they count on.
// `tick`: when it was seen (`answerTick`). `endedPulls`: how many first full downloads had ended by then.
type ArrivedChange = { days: readonly string[]; tick: number; endedPulls: number }

type ReadingsNow = { status: string; readings: ReadingsForScore } | null

// What can change while a pass waits or runs: asked each time it is needed, never kept.
export type PastScoreWriterDependencies = {
  // The saved readings as they are on screen; null without them.
  savedNow: () => ReadingsNow
  // How many first full downloads have ended.
  endedPulls: () => number
  // The check-in answers still being saved.
  localWrites: () => Promise<void>
  isMounted: () => boolean
  // The weights still being read, and the load they were last read for.
  weightReads: () => Promise<void>
  weightReadLoad: () => number
  // A waiting pass was thrown away for newer readings, whose own pass doesn't have yesterday.
  askForYesterday: () => void
  onWeeklyRead: (read: WeeklyRead) => void
}

// One recalculation, as it was when the pass was asked for.
export type PastScorePass = {
  snapshotStore: ScoreSnapshotStore
  store: Pick<CheckInStore, 'loadDays'>
  // Today's check-in day, its score, and the check-ins it comes from.
  day: string
  result: ScoreResult
  records: readonly CheckInRecord[]
  sources: Omit<DayScoringSources, 'records'>
  guard: HealthEraseGuard
  loadCount: number
  isWeeklySettled: boolean
  // The first full downloads that had ended before the weekly answers were read.
  pullsInWeekly: number
  takeAnsweredFrom: (() => readonly string[]) | undefined
  // The review day to compare with; null while the weekly answers load or that day isn't known.
  reviewDay: string | null
  weeklyKey: string
  readWeight: (arePastDaysSaved: boolean) => Promise<void>
}

export type PastScoreWriter = {
  run: (pass: PastScorePass) => void
  // An answer for a past day: its score is written again.
  markAnswered: (day: string) => void
  // Something late came in for yesterday: the next pass scores it once more.
  scoreYesterdayAgain: () => void
  // Check-ins were pulled: the review day is worked out again.
  notePulledDays: () => void
  // After every pass asked for so far.
  settled: () => Promise<void>
}

// RF-23 PR C and RF-223, the score writer (the rules: scoreSnapshots.ts). After each recalculation the hook asks for a pass:
// 1. Past days that have a row, once the weekly answers are in: yesterday once per load (late Health for it), every past
//    day answered since the last write, the days that count a changed weekly answer (RF-113 1), and the days of the stored
//    list: late readings, deleted readings, weights, waists and sleep times, and answers from before the app was last closed
//    (RF-243). They wait for this phone's first full pull
//    when signed in (RF-113 2) and for the Health import floor.
// 2. Then today's row from the score of the pass, in its own step, so it is written even when step 1 failed.
// 3. Only when both worked, the followed changes go from the stored list. The list comes with the weekly data and with the
//    readings, each read before its rows; a pass uses the entries that are still stored. Cleared sleep times
//    and answered days belong to the check-ins: `clearedNights`, `answeredDays`.
// A failed or skipped step 1 is tried again on the next recalculation; answered days stay pending until written. Writes run
// in order on their own queue; a failure is logged and never shown, because the check-in answers themselves were saved.
// When the health agreement stopped counting (RF-250), the first refused write means that the whole pass isn't finished: the
// list, the answered days and the older weights stay as they were, for the first pass after a "yes".
// 4. Then the weekly score Home's trend compares with is read from the rows (scoreTrend.ts).
// 5. Then the weight is read a second time in this load, once: the past days are saved, so only the newest one stays.
// Nothing more is written once the saved readings are read again, also by a pass that already waits in the queue.
export const createPastScoreWriter = ({
  savedNow,
  endedPulls,
  localWrites,
  isMounted,
  weightReads,
  weightReadLoad,
  askForYesterday,
  onWeeklyRead,
}: PastScoreWriterDependencies): PastScoreWriter => {
  let queue: Promise<void> = Promise.resolve()
  // The answered past days, each with the tick of its latest answer.
  const pastDaysAnswered = new Map<string, number>()
  let answerTick = 0
  let yesterdayLoad: number | null = null
  // The weekly review answers as the writer last saw them; a change marks the past days that count them (RF-113 1).
  let weeklySeen: WeeklyAnswerSaves | null = null
  // The loads whose past days were written, and whose older weights were cleared after it.
  let pastDaysSavedLoad: number | null = null
  let weightsClearedLoad: number | null = null
  // The last changes followed from the stored list: a change of them means the review day is worked out again too.
  let followedChanges = ''
  // The ends the writer has taken over in `weeklySeen`.
  let pullsSeen = 0
  // Changed weekly answers this phone didn't give, until it is known that the first full download didn't bring them.
  let arrivedChanges: readonly ArrivedChange[] = []
  const weeklyRecalculation: WeeklyRecalculationCache = { current: null }

  const run = ({ snapshotStore, store, day, result, records, sources, guard, loadCount, isWeeklySettled, pullsInWeekly, takeAnsweredFrom, reviewDay, weeklyKey, readWeight }: PastScorePass): void => {
    if (isWeeklySettled && sources.weekly) {
      for (const from of takeAnsweredFrom?.() ?? []) {
        for (const changedDay of pastDaysFrom(from, day)) pastDaysAnswered.set(changedDay, (answerTick += 1))
      }
      const saves = weeklyAnswerSaves(sources.weekly)
      const changedDays = weeklySeen ? daysAfterWeeklyChanges(weeklySeen, saves, day) : []
      // Not when the download ended since: these are what it brought.
      if (changedDays.length > 0 && pullsSeen === endedPulls()) {
        arrivedChanges = [...arrivedChanges, { days: changedDays, tick: (answerTick += 1), endedPulls: endedPulls() }]
      }
      weeklySeen = saves
    }
    if (isWeeklySettled) pullsSeen = pullsInWeekly
    const isWeeklyBehindPull = () => pullsInWeekly !== endedPulls()
    // False once the readings this score comes from are read again, failed to, or were replaced.
    const areReadingsStillCurrent = () => {
      const saved = savedNow()
      return saved === null || (saved.status === 'ready' && saved.readings === sources.readings)
    }
    const scoresYesterday = isWeeklySettled && yesterdayLoad !== loadCount
    if (scoresYesterday) yesterdayLoad = loadCount
    // Late readings, deleted readings, weights, waists and sleep times, and past days' answers still to follow, set at the start of the pass.
    let changes: readonly ScoreChange[] = []
    // Those that can take something away: not a night that has times again.
    let deletions: readonly ScoreChange[] = []
    // Until the answers moved out of the setup answers are in the weekly ones, an area can be missing for a moment.
    // Also when that can't be read.
    let isBehindCopy = true
    // Each answered day with the tick of its latest answer: a day answered again while it is written stays pending.
    const answered = isWeeklySettled ? [...pastDaysAnswered] : []
    const arrived = arrivedChanges
    // Marks the days of `arrived`, unless the first full download brought them.
    const markArrivedChanges = async () => {
      if (arrived.length === 0) return
      const isPullFinished = await snapshotStore.hasFinishedFirstPull()
      const waiting = arrived.filter((change) => arrivedChanges.includes(change))
      arrivedChanges = arrivedChanges.filter((change) => !arrived.includes(change))
      if (!isPullFinished) return
      for (const { days, tick, endedPulls: endsThen } of waiting) {
        if (endsThen !== endedPulls()) continue
        for (const changedDay of days) {
          if ((pastDaysAnswered.get(changedDay) ?? 0) < tick) pastDaysAnswered.set(changedDay, tick)
          answered.push([changedDay, tick])
        }
      }
    }
    const writePastDays = async (): Promise<boolean> => {
      await markArrivedChanges()
      if (isWeeklyBehindPull() || !areReadingsStillCurrent()) return false
      isBehindCopy = await snapshotStore.isBehindSetupCopy(sources.weekly)
      if (isBehindCopy) return false
      if (isWeeklySettled) {
        const listed = await snapshotStore.keepStoredChanges([...(sources.weekly?.scoreChanges ?? []), ...(sources.readings?.scoreChanges ?? [])])
        await localWrites().catch(() => undefined)
        const nights = await snapshotStore.clearedNights(day, records, store.loadDays)
        changes = [...listed, ...nights.changes, ...(await snapshotStore.answeredDays())]
        deletions = [...listed, ...nights.cleared]
        if (changes.length > 0) followedChanges = changes.map(({ kind, day: from, token }) => `${kind} ${from} ${token}`).join()
      }
      // With every score: a changed answer gets today as its day even when no past day is written (RF-219).
      const answerChanges = await snapshotStore.noteAnswers(day, sources, guard)
      if (answerChanges === null) return false
      if (!scoresYesterday && answered.length === 0 && changes.length === 0) return true
      const floor = await snapshotStore.pastDaysFloor()
      if (!floor.canWrite) return false
      const bounds = { today: day, onboardingDay: sources.setupDay, floorDay: floor.floorDay }
      const followed = await daysToFollow(snapshotStore, changes, day)
      const past = pastDaysToRewrite([...(scoresYesterday ? [addDays(day, -1)] : []), ...followed, ...answered.map(([answeredDay]) => answeredDay)], bounds)
      if (past.length === 0) return true
      // Past days are scored from the stored check-ins, after any answer still being written.
      await localWrites().catch(() => undefined)
      const written = await writePastScoreSnapshots(snapshotStore, past, { loadRecords: store.loadDays, sources, answerChanges, today: day, changes: deletions, guard, isStillCurrent: areReadingsStillCurrent })
      return written !== null && areReadingsStillCurrent()
    }
    // Not while a deleted weight still waits: the past days may need the older one.
    const clearOlderWeights = async () => {
      if (pastDaysSavedLoad !== loadCount || weightReadLoad() !== loadCount) return
      await weightReads()
      const isDeletionWaiting = await snapshotStore.isWeightDeletionWaiting().catch((error: unknown) => {
        logStorageFailure('checkIn', error)
        return true
      })
      if (!isMounted() || isDeletionWaiting || weightsClearedLoad === loadCount) return
      weightsClearedLoad = loadCount
      await readWeight(true)
    }
    const retryLater = () => {
      if (!scoresYesterday || yesterdayLoad !== loadCount) return
      yesterdayLoad = null
      if (isMounted() && savedNow()?.status === 'ready' && !areReadingsStillCurrent()) askForYesterday()
    }
    // The past days were written, then today's score was refused.
    const reopenPastDays = () => {
      for (const [answeredDay, tick] of answered) if (!pastDaysAnswered.has(answeredDay)) pastDaysAnswered.set(answeredDay, tick)
      if (scoresYesterday && pastDaysSavedLoad === loadCount) pastDaysSavedLoad = null
      retryLater()
    }
    // Read once the weekly answers have loaded (or failed to): the past days wait for them, and a read before they
    // are written could show an old comparison.
    const showWeekly = async () => {
      if (reviewDay === null) return
      const key = weeklyKey
      const next = await readWeekly(snapshotStore, store, {
        key,
        reviewDay,
        day,
        configVersion: result.configVersion,
        sources,
        deletions,
        guard,
        // Past-day answers, weekly changes and pulls bump `answerTick`: the review day is scored again after them.
        cache: { key: `${key}|${answerTick}|${followedChanges}`, entry: weeklyRecalculation },
      })
      if (isMounted()) onWeeklyRead(next)
    }
    queue = queue
      .then(writePastDays)
      .then(
        (isWritten) => {
          if (!isWritten) {
            retryLater()
            return false
          }
          for (const [answeredDay, tick] of answered) if (pastDaysAnswered.get(answeredDay) === tick) pastDaysAnswered.delete(answeredDay)
          if (isWeeklySettled && scoresYesterday) pastDaysSavedLoad = loadCount
          return true
        },
        (error: unknown) => {
          retryLater()
          logStorageFailure('checkIn', error)
          return false
        },
      )
      .then(async (arePastDaysWritten) => {
        if (!areReadingsStillCurrent()) return
        const outcome = await snapshotStore.saveShown(
          day,
          result,
          // Before the weekly answers are in, an area can be missing for a moment.
          { health: sources.health, records, changes: deletions, isStillLoading: !isWeeklySettled || isBehindCopy, isStillCurrent: areReadingsStillCurrent },
          guard,
        )
        if (outcome === 'refused') {
          if (arePastDaysWritten) reopenPastDays()
          return
        }
        if (outcome !== null && arePastDaysWritten) await snapshotStore.clearChanges(changes)
      })
      .catch((error: unknown) => logStorageFailure('checkIn', error))
      .then(showWeekly)
      // Outside the queue: a slow health app never holds back a score.
      .then(() => void clearOlderWeights())
  }

  return {
    run,
    markAnswered: (day) => void pastDaysAnswered.set(day, (answerTick += 1)),
    scoreYesterdayAgain: () => {
      yesterdayLoad = null
    },
    notePulledDays: () => {
      answerTick += 1
    },
    settled: () => queue,
  }
}
