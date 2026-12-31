import { calculateScore, checkInDayFor, currentScoringConfig, previousScoringConfigOf, type ScoreResult, type ScoringInput } from '@tothe100/core-scoring'
import { readHealthCoverageReport, type HealthCoverageReport } from '@tothe100/platform-health'
import { isHealthErasedError, type CheckInAnswers, type CheckInRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { addDays, answeredCount, emptyAnswers, isCheckInDone, msUntilCheckInChange, planCheckIn, type AnswersChange, type AnswersPatch, type CheckInPlan } from '../checkInAnswers'
import { checkInHistoryFor, checkInScoringInputFor, hasSleepForLastNight, type CheckInScoringContext } from '../checkInScore'
import type { CheckInStore } from '../checkInStore'
import { emptyCheckIn } from '../onboardingAnswers'
import { asksDrinksFor, type LoggedAlcohol } from '../focusDays'
import { writeOnboardingCheckIn } from '../onboardingCheckIn'
import { canCalculateScore, canReadHealth } from '../onboardingFlow'
import { setupDayFor } from '../setupAnswers'
import { isScoringUpdated, type ScoreUnder } from '../scoringUpdate'
import { weeklyScoringSources, type DeletedMeasures, type WeeklyScoringData } from '../weeklyReviewScore'
import { useLogNotSaved, type LogNotSavedState } from './useLogNotSaved'
import { useExternalReload } from './useExternalReload'
import { useHealthOnReturn } from './useHealthOnReturn'
import { useOnboarding } from './useOnboarding'
import type { Notice } from './useReadOnShow'
import { useReviewDays } from './useReviewDays'
import { useStoredAnswers, type AnswersRead } from './useStoredAnswers'
import { useOptionalWeeklyReview } from './useWeeklyReview'
import { useOptionalQuitPlan } from './useQuitPlan'
import { useSavedReadings } from './useSavedReadings'
import type { ScoringQuitPlan } from '../quitPlan'
import type { ReadingsForScore } from '../savedReadings'
import { logStorageFailure } from '../storageFailureLog'
import {
  backfillDayCount,
  daysAfterNewReadings,
  daysAfterWeeklyChanges,
  daysToBackfill,
  deletedMeasuresBetween,
  isHealthMissing,
  pastDaysFrom,
  pastDaysToRewrite,
  scoreAgainForDay,
  weeklyAnswerSaves,
  writePastScoreSnapshots,
  type DayScoringSources,
  type WeeklyAnswerSaves,
} from '../scoreSnapshots'
import {
  isSameWeeklyScore,
  lastReviewDayBefore,
  readWeeklyScore,
  type EarliestScoreDayState,
  type WeeklyRecalculationCache,
  type WeeklyScore,
  type WeeklyScoreState,
} from '../scoreTrend'
import type { HealthEraseGuard } from '../weeklyReviewStore'

// The mood window (30 days) is the longest check-in window in the scoring spec (section 5).
export { historyDayCount } from '../checkInScore'

export type CheckInStatus = 'loading' | 'error' | 'ready'

// Without the score consent nothing is scored (compliance 3.3); the answers stay on the phone only.
// `isPaused`: a stored "yes" waits for a new answer or an app update, so the screens say "paused", not "off" (RF-156).
// `input` is what the result was calculated from (area detail quotes it); optional so tests can pass a result alone.
export type CheckInScoreState =
  | { status: 'loading' }
  | { status: 'noConsent'; isPaused: boolean }
  | { status: 'ready'; result: ScoreResult; input?: ScoringInput }

// The last stored daily score (build spec 3.4): Home shows it at once on a cold start, while today's score is still
// calculated, and the recalculated score replaces it in place. `total` is the current config's area count.
export type StoredScore = { score: number; measured: number; total: number }

const scoringAreaCount = Object.keys(currentScoringConfig.components).length

// 'snapSaved': "Saved to today." after a Snap or say log (snap-confirm 7.3).
// 'firstDone': today's first Done. 'changed': a later one the same day (MF-17), or a Done after 04:00 in a check-in
// opened before it: "All done for today" would not be true.
export type CheckInFinish = 'firstDone' | 'changed'

export type CheckInToast = 'changesSaved' | 'snapSaved' | 'weekSaved'

// Where the toast is drawn: on Home, or on the check-in sheet when that sheet is on top (a Snap or say log saved
// from the check-in Food or Drinks card), so it never sits hidden under the sheet.
export type CheckInToastPlace = 'home' | 'checkInSheet'

// Settings the check-in depends on. Inside QuitPlanProvider the quit plan comes from the tobacco row and `quitDate` is
// not read; it stays for tests and stories without the plan provider (an active smoker's plan).
export type CheckInSettings = {
  // Quit mode's quit date, "YYYY-MM-DD"; null when quit mode is off.
  quitDate: string | null
  extrasTurnedOn: boolean
}

// TODO(Sulaman): read the Extras setting once Me → Extras is built.
export const defaultCheckInSettings: CheckInSettings = { quitDate: null, extrasTurnedOn: false }

export type CheckInContextValue = {
  status: CheckInStatus
  // Today's check-in day ("YYYY-MM-DD"); the day starts at 04:00.
  checkInDay: string
  // The check-in day setup finished (`setupDayFor`): the date of its weight and close people. Null: not known.
  setupDay: string | null
  // Quit mode's quit date (a check-in day), or null when quit mode is off. Area detail picks the quit day 1 row from it.
  quitDate: string | null
  answersFor: (day: string) => CheckInAnswers | null
  // Whether the drinks card applies on that day: every day after "Yes", only days with a logged drink after "No or rarely".
  asksDrinksOn: (day: string) => boolean
  // The meal logs sit below this provider and hand in their lookup here, for `asksDrinksOn`.
  setLoggedAlcohol: (lookup: LoggedAlcoholLookup) => void
  // The cards that apply right now. The sheet keeps the plan it opened with.
  planNow: () => CheckInPlan
  isDone: boolean
  // Saves one tap at once, for the day the card records. Writes run in order. A change that builds on the day's answers (a
  // list) is a function: after a health erase it is made again on the answers read after it (RF-165).
  // `dropIfErasedSince`: not saved after an erase since that count, for what was worked out from other stored data.
  answer: (day: string, change: AnswersPatch | AnswersChange, options?: { dropIfErasedSince?: number }) => void
  // True after a write failed, until the next one succeeds.
  saveError: boolean
  // The last failed save: a new one each time an answer isn't saved.
  saveErrorNotice: Notice | null
  // Done with at least one answer: marks the plan's day done. After the first Done the finished screen opens; after a
  // later one, or when that day is over by now, the check-in says "Changes saved." (`showToast`). Resolves false if nothing is answered, or if a
  // health erase came after the answers on screen were read (RF-165).
  finish: (plan: CheckInPlan) => Promise<CheckInFinish | false>
  score: CheckInScoreState
  // While `score` is loading: the last stored daily score, or null (none stored, not read yet, from another scoring
  // config, or no snapshot store).
  storedScore: StoredScore | null
  // The last weekly score Home's trend compares with (RF-23 reader; score display rules rows 4b, 7 and 8).
  lastWeeklyScore: WeeklyScoreState
  // The earliest daily score row and the stored erase floor, read with the weekly score: Home's baseline day 1 (RF-113 14).
  earliestScoreDay: EarliestScoreDayState
  // The stored daily scores of past days, read after any past day still being written (Progress, past weeks). Rejects
  // when they can't be read.
  readPastScores: (fromDay: string, toDay: string) => Promise<ReadonlyMap<string, number>>
  // Asks for a sync pass while `earliestScoreDay` waits for this phone's first full pull.
  requestFirstPull: () => void
  // Score display rules row 6: the current scoring config was released in the last 7 days and moved today's score by 1
  // or more (`isScoringUpdated`, worked out in memory, never stored). Home, weekly review step 1 and Why your score moved.
  scoringUpdated: boolean
  // The 30-day Apple Health or Health Connect import; null without health consent, a connection or data.
  health: HealthCoverageReport | null
  // The health erase count from before `health` and the check-ins were read (RF-131). Undefined when the store has none.
  healthEraseCount: number | undefined
  // Everything but the check-ins that today's score is calculated from, as they are now: the onboarding answers, the
  // country, Health, the weekly review answers, the quit plan, the tobacco row and the saved readings. Read by the dev seed (DebugSeedScreen),
  // so a row it writes is scored from the same sources as Home.
  scoringSources: () => Omit<DayScoringSources, 'records'>
  toast: CheckInToast | null
  toastPlace: CheckInToastPlace
  showToast: (toast: CheckInToast, place?: CheckInToastPlace) => void
  dismissToast: () => void
  retry: () => void
} & LogNotSavedState

type LoggedAlcoholLookup = (day: string) => LoggedAlcohol

const noLogsRead: LoggedAlcoholLookup = () => null

export const CheckInContext = createContext<CheckInContextValue | null>(null)

// What the score writer read after its pass: the weekly score and Home's baseline inputs (RF-113 14).
type WeeklyRead = { key: string; weekly: WeeklyScore | null; earliestDay: string | null; eraseFloorDay: string | null; firstPullPending: boolean }

export const useCheckIn = (): CheckInContextValue => {
  const value = useContext(CheckInContext)
  if (!value) throw new Error('useCheckIn must be used inside CheckInProvider')
  return value
}

const answerKeys = Object.keys(emptyAnswers) as (keyof CheckInAnswers)[]

// Same rule as the repository: clearing every answer makes the day not done again.
const applyPatch = (record: CheckInRecord | undefined, day: string, patch: AnswersPatch, now: string): CheckInRecord => {
  const next: CheckInRecord = { ...emptyAnswers, id: '', doneAt: null, ...record, ...patch, day, updatedAt: now }
  return answerKeys.every((key) => next[key] === null) ? { ...next, doneAt: null } : next
}

const recordOf = (records: readonly CheckInRecord[], day: string) => records.find((record) => record.day === day)

const changesAnything = (answers: CheckInAnswers, patch: AnswersPatch): boolean =>
  answerKeys.some((key) => patch[key] !== undefined && JSON.stringify(patch[key]) !== JSON.stringify(answers[key]))

const noRecords: CheckInRecord[] = []

const nothingDeleted: DeletedMeasures = { weightDays: [], waistDays: [] }

// Loads the last 30 days of check-ins once onboarding is finished, saves every tap and keeps today's score current.
export const useCheckInState = (
  openStore: () => Promise<CheckInStore>,
  { quitDate: settingsQuitDate, extrasTurnedOn }: CheckInSettings = defaultCheckInSettings,
): CheckInContextValue => {
  const { status: onboardingStatus, completed, completedAt, answers, answersHealthEraseCount, healthConsent, healthAccessVersion, healthCheckCount, pauseReason, services, update } = useOnboarding()
  // Read once at load, for screen 8's answers (onboarding T9); a change to them must not reload the check-in.
  const onboardingRef = useRef({ answers, healthConsent, completedAt, answersHealthEraseCount })
  onboardingRef.current = { answers, healthConsent, completedAt, answersHealthEraseCount }
  const weekly = useOptionalWeeklyReview()
  const quitPlanState = useOptionalQuitPlan()
  // Card E asks only while a plan is active; a finished plan stops it (quit-plan 6.2, 6.3).
  const quitDate = quitPlanState ? quitPlanState.activeQuitDate : settingsQuitDate
  const planFromProvider = quitPlanState ? quitPlanState.scoringPlan : undefined
  const quitPlan = useMemo(
    (): ScoringQuitPlan | null =>
      planFromProvider !== undefined ? planFromProvider : settingsQuitDate ? { status: 'active', quitDate: settingsQuitDate } : null,
    [planFromProvider, settingsQuitDate],
  )
  // The live tobacco row is the scoring base once it exists (Hirao, #167 review); else the onboarding answer.
  const tobaccoRow = quitPlanState?.isRead ? quitPlanState.row : null
  // The plan is read (and ended on its anniversary) before anything is scored (architecture 6.3 section 3): no number
  // while it loads or after its first read failed (Home shows the failure), never one from the onboarding answer instead.
  const isQuitPlanUnread = quitPlanState !== null && !quitPlanState.isRead
  // A failed read again keeps the number from the last good read on screen, but nothing is stored from it: the plan
  // may have changed since (a pulled row, its anniversary). The writer runs again once a read succeeds.
  const isQuitPlanFailed = quitPlanState?.status === 'error'
  // No number while the saved readings load the first time, as for the quit plan. After a failed first read Health
  // numbers says "not measured yet" and the number is the other areas'; while they are read again, and when that fails,
  // the last good readings stay. Nothing is stored in any of these, and the writer runs again once a read succeeds.
  const saved = useSavedReadings()
  const readings = saved?.isRead ? saved.readings : null
  const areReadingsLoading = saved?.status === 'loading' && !saved.isRead
  const areReadingsCurrent = saved === null || saved.status === 'ready'
  // Read by the score writes that wait in the queue.
  const savedNow = useRef(saved)
  savedNow.current = saved
  const readingsEraseCount = readings?.healthEraseCount
  const [status, setStatus] = useState<CheckInStatus>('loading')
  const [storedScore, setStoredScore] = useState<StoredScore | null>(null)
  // Read by the load below without reloading on each change: a retry after an error shows loading, even on a new day.
  const statusRef = useRef(status)
  statusRef.current = status
  const [dateKeys, setDateKeys] = useState<readonly string[]>([])
  // The days in memory too: an answer for a new day can come before that day's own load.
  const readDays = useCallback(
    (store: CheckInStore, current: CheckInRecord[]) => store.loadDays([...new Set([...dateKeys, ...current.map(({ day }) => day)])].sort()),
    [dateKeys],
  )
  const {
    answers: records,
    answersRef: recordsRef,
    storeRef,
    localWrites,
    saveError,
    saveErrorNotice,
    commit,
    readStored,
    setStored,
  } = useStoredAnswers<CheckInStore, CheckInRecord[]>({ initial: noRecords, read: readDays })
  const [health, setHealth] = useState<HealthCoverageReport | null>(null)
  const [loggedAlcoholOn, setLoggedAlcoholOn] = useState<LoggedAlcoholLookup>(() => noLogsRead)
  const setLoggedAlcohol = useCallback((lookup: LoggedAlcoholLookup) => setLoggedAlcoholOn(() => lookup), [])
  const [healthEraseCount, setHealthEraseCount] = useState<number | undefined>(undefined)
  const [toast, setToast] = useState<CheckInToast | null>(null)
  const [toastPlace, setToastPlace] = useState<CheckInToastPlace>('home')
  const { logNotSaved, watchLogSave, moveLogNotSavedToHome, dismissLogNotSaved, forgetLogs } = useLogNotSaved()
  const [attempt, setAttempt] = useState(0)
  const pastDaysAnswered = useRef(new Map<string, number>())
  const answerTick = useRef(0)
  const isReadyToLoad = onboardingStatus === 'ready' && completed
  const mayReadHealth = canReadHealth(healthConsent, answers)
  const hasScoreConsent = canCalculateScore(healthConsent)

  // MF-18: today's check-in day, read again when the app comes to the foreground and at the next 04:00 or 12:00 while it
  // is open. Before, it was read once at load, so an app left open overnight showed yesterday's check-in as done.
  const [today, setToday] = useState(() => checkInDayFor(services.now()))
  const [clockTick, setClockTick] = useState(0)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      setToday(checkInDayFor(services.now()))
      // The morning window can end on the same day: render again so the plan (and Done) is worked out afresh.
      setClockTick((tick) => tick + 1)
    }
    const schedule = () => {
      if (timer !== undefined) clearTimeout(timer)
      timer = setTimeout(() => {
        refresh()
        schedule()
      }, msUntilCheckInChange(services.now()))
    }
    schedule()
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return
      refresh()
      schedule()
    })
    return () => {
      if (timer !== undefined) clearTimeout(timer)
      subscription.remove()
    }
  }, [services])
  // Read only when the time setup finished isn't known.
  const [firstCheckInDay, setFirstCheckInDay] = useState<string | null>(null)
  const setupDay = setupDayFor(completedAt, firstCheckInDay)
  // The day the records were last loaded for: a new day reloads them quietly, without the loading state.
  const loadedDay = useRef<string | null>(null)
  // The time that load used. Until the new day's records are in, the score keeps it, so the old records are never
  // scored as if they were the new day's (Hirao's review of MF-18, 5).
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)
  // Counts successful loads: the score writer backfills once per load (a reload after an erase included).
  const [loadCount, setLoadCount] = useState(0)

  // The erase count of the onboarding answers whose screen 8 answers were refused (RF-134), until they are read again.
  const refusedScreen8Count = useRef<number | undefined>(undefined)

  // The agreement the last load started with: setup's mood and drinks move or go once there is a "yes" (onboardingCheckIn.ts).
  const loadedAgreement = useRef({ hasScoreConsent, mayReadHealth })

  const loadsStarted = useRef(0)
  useEffect(() => {
    loadsStarted.current += 1
    if (!isReadyToLoad) return undefined
    let isActive = true
    let unsubscribeErase: (() => void) | undefined
    const isNewDay = loadedDay.current !== null && loadedDay.current !== today
    // A new day reloads quietly, unless the error screen is up: then retry() shows loading (Hirao's #427 review).
    // So does a new answer to the health agreement, or an open check-in would close while it is being filled in.
    const before = loadedAgreement.current
    loadedAgreement.current = { hasScoreConsent, mayReadHealth }
    const isOnlyNewAgreement = before.hasScoreConsent !== hasScoreConsent && before.mayReadHealth === mayReadHealth
    const isQuietReload = (isNewDay && statusRef.current !== 'error') || (isOnlyNewAgreement && statusRef.current === 'ready')
    if (!isQuietReload) {
      setStatus('loading')
      // Read again below: an erase may have removed the rows.
      setStoredScore(null)
    }
    const load = async () => {
      try {
        const store = await openStore()
        if (!isActive) return
        // MF-21: after a health erase, load again from scratch (records, Health under the new import floor, the stored
        // score). Heard from the moment the store opens, not only once ready (RF-121, Hirao's #480 review): an erase
        // during this load (another phone's, pulled at start, or a carried one restored at sign-in) would otherwise leave
        // the stored score from before it on Home, and this load's reads from before it. Added with no await after the
        // store opens, so an erase is either committed before any read below or heard here. Before ready the stored score
        // goes in the same render, as other screens reload on the erase too; once ready it is not on screen, and the
        // reload clears it (clearing it here would draw the old trend once more).
        unsubscribeErase = store.onHealthErased?.(() => {
          if (statusRef.current !== 'ready') setStoredScore(null)
          forgetLogs()
          setAttempt((value) => value + 1)
        })
        // Build spec 3.4 (RF-119): the last stored score first, before the check-ins and Health are read, so a phone with
        // a stored score never shows the loading card for the whole load. One indexed read; a failure only skips it.
        if (!isQuietReload && store.scoreSnapshots) {
          const row = await store.scoreSnapshots.latestRow(today).catch((error: unknown) => {
            logStorageFailure('checkIn', error)
            return null
          })
          if (!isActive) return
          // A row from another scoring config is not shown (RF-121, Hirao's #480 review): after a scoring update its number
          // is one the current method does not give, and "Scoring updated" (row 6) can only show once today's score is
          // ready. The loading card instead, which today's card may only shrink from (RF-119).
          if (row && row.configVersion === currentScoringConfig.version) {
            setStoredScore({ score: row.score, measured: row.measuredCount, total: scoringAreaCount })
          }
        }
        // Onboarding T9: screen 8's mood and drinks become day 1's check-in, then leave the onboarding answers. Only ever
        // writes onboarding day 1, and only while that day has no record (onboardingCheckInStep), so a new `today`, an
        // erase reload or a restart never writes them twice or brings them back.
        // RF-134: neither the write nor the clearing happens after an erase since these answers were read.
        const onboarding = onboardingRef.current
        const screen8Guard: HealthEraseGuard = { unlessHealthErasedSince: onboarding.answersHealthEraseCount }
        // In the queue of this screen's own writes: a check-in may be open, and an answer given there always wins.
        const moving = localWrites.current
          .catch(() => undefined)
          .then(() => writeOnboardingCheckIn(store, { ...onboarding, now: services.now() }, screen8Guard))
          .catch((error: unknown) => {
            if (isHealthErasedError(error)) refusedScreen8Count.current = onboarding.answersHealthEraseCount
            else logStorageFailure('checkIn', error)
            return false
          })
        localWrites.current = moving.then(() => undefined)
        const movedOnboardingAnswers = await moving
        if (movedOnboardingAnswers) update((current) => ({ ...current, checkIn: emptyCheckIn }), screen8Guard)
        // After this screen's own writes, and again if one came in while reading: an answer given during a new day's
        // quiet reload stays on screen (the rule of useExternalReload; Hirao's review of MF-18, 4).
        const keys = checkInHistoryFor(today)
        let now = services.now()
        let loaded: CheckInRecord[] = []
        let writes: Promise<void> | null = null
        const readHistory = async () => {
          do {
            writes = localWrites.current
            await writes.catch(() => undefined)
            now = services.now()
            loaded = await store.loadDays(keys)
          } while (isActive && localWrites.current !== writes)
        }
        await readHistory()
        const firstDay = setupDayFor(onboarding.completedAt, null) === null ? ((await store.firstDay?.()) ?? null) : null
        if (!isActive) return
        let report: HealthCoverageReport | null = null
        if (mayReadHealth) {
          try {
            report = await readHealthCoverageReport(services.healthAdapter, { timeZone: services.timeZone, now })
          } catch {
            // Without health data the check-in asks for sleep and the score uses the answers alone.
            report = null
          }
        }
        // The Health read is a wait too: an answer given during it means reading the days again (not Health).
        if (isActive && localWrites.current !== writes) await readHistory()
        if (!isActive) return
        storeRef.current = store
        loadedDay.current = today
        setLoadedAt(now)
        setFirstCheckInDay(firstDay)
        setLoadCount((count) => count + 1)
        // The count from before the days were read.
        setStored({ answers: loaded, eraseCount: store.healthEraseCount })
        setDateKeys(keys)
        setHealth(report)
        setHealthEraseCount(store.healthEraseCount)
        setStatus('ready')
      } catch (error) {
        // Logged in development builds only, without key material; release builds show the error state alone.
        logStorageFailure('checkIn', error)
        if (isActive) setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
      unsubscribeErase?.()
    }
  }, [isReadyToLoad, hasScoreConsent, mayReadHealth, healthAccessVersion, openStore, services, attempt, setStored, storeRef, localWrites, today, update])

  // The latest weight from the health app (RF-234). What it saves comes back with the weekly review's data. One reading at
  // a time. `goneWeightDays`: days whose weight was gone from the health app, until that data is here without it.
  const weightQueue = useRef<Promise<void>>(Promise.resolve())
  const goneWeightDays = useRef<readonly string[]>([])
  const [goneWeightTick, setGoneWeightTick] = useState(0)
  const readWeight = useCallback(
    (arePastDaysSaved: boolean): Promise<void> => {
      weightQueue.current = weightQueue.current
        .then(async () => {
          const settled = await services.readLatestWeight?.({ arePastDaysSaved })
          if (!settled || settled.goneDays.length === 0) return
          goneWeightDays.current = [...goneWeightDays.current, ...settled.goneDays]
          setGoneWeightTick((tick) => tick + 1)
        })
        .catch((error: unknown) => logStorageFailure('checkIn', error))
      return weightQueue.current
    },
    [services],
  )
  // Once per load, and only once the weekly review listens for changes. Older weights stay until the past days are saved.
  const weightReadLoad = useRef(0)
  const isWeeklyLoading = weekly?.status === 'loading'
  useEffect(() => {
    if (loadCount === weightReadLoad.current || isWeeklyLoading || !mayReadHealth) return
    weightReadLoad.current = loadCount
    void readWeight(false)
  }, [loadCount, isWeeklyLoading, mayReadHealth, readWeight])

  // After the load's own effect, so a load that starts in the same render is counted first.
  useHealthOnReturn({
    services,
    mayReadHealth,
    // Safe to read the ref: the load sets it in the same render batch as `loadCount`.
    isLoaded: status === 'ready' && loadedDay.current === today,
    loadsStarted,
    healthCheckCount,
    today,
    onRead: setHealth,
    readWeight: () => void readWeight(false),
  })

  // RF-134: screen 8's answers were refused because the onboarding answers were read before an erase. An erase taken over
  // at sign-in keeps them, so load again once the answers are read again, or day 1's check-in would miss them.
  useEffect(() => {
    if (refusedScreen8Count.current === undefined || refusedScreen8Count.current === answersHealthEraseCount) return
    refusedScreen8Count.current = undefined
    setAttempt((value) => value + 1)
  }, [answersHealthEraseCount, loadCount])

  // Sync wrote check-ins from another phone: reload quietly, after any local write still in the queue.
  // A pull can change the past days the row 7 recalculation is scored from, so it counts as a past-day change too.
  const applyPulled = useCallback(
    (loaded: AnswersRead<CheckInRecord[]>) => {
      answerTick.current += 1
      setStored(loaded)
    },
    [setStored],
  )
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites, load: readStored, apply: applyPulled })

  // The current day straight away; its records arrive with the quiet reload above.
  const checkInDay = today
  const answersFor = useCallback((day: string) => records.find((record) => record.day === day) ?? null, [records])

  const answer = useCallback(
    (day: string, change: AnswersPatch | AnswersChange, { dropIfErasedSince }: { dropIfErasedSince?: number } = {}) => {
      // An answer for a past day (a card that records yesterday) rewrites that day's score row (RF-23 PR C).
      if (day < checkInDayFor(services.now())) pastDaysAnswered.current.set(day, (answerTick.current += 1))
      const now = services.now().toISOString()
      const patchFor = (current: readonly CheckInRecord[]) => {
        const answersNow = recordOf(current, day) ?? emptyAnswers
        const patch = typeof change === 'function' ? change(answersNow) : change
        return { patch, isChange: changesAnything(answersNow, patch) }
      }
      void commit({
        apply: (current) => {
          const { patch, isChange } = patchFor(current)
          if (!isChange) return current
          const next = applyPatch(recordOf(current, day), day, patch, now)
          return [...current.filter((record) => record.day !== day), next].sort((a, b) => a.day.localeCompare(b.day))
        },
        save: async (store, before, guard) => {
          const { patch } = patchFor(before)
          if (Object.keys(patch).length > 0) await store.saveAnswers(day, patch, guard)
        },
        dropAfterErase: dropIfErasedSince === undefined ? false : { since: dropIfErasedSince },
      }).catch(() => undefined)
    },
    [commit, services],
  )

  const asksDrinksOn = useCallback(
    (day: string) => asksDrinksFor(answers.alcohol, loggedAlcoholOn(day), answersFor(day)?.drinks ?? null),
    [answers.alcohol, answersFor, loggedAlcoholOn],
  )

  // `clockTick`: the plan reads the time, so at 12:00 it must be a new one for the screens that use it (RF-208).
  const planNow = useCallback(
    () =>
      planCheckIn({
        now: services.now(),
        answersFor,
        asksSleep: !hasSleepForLastNight(health, checkInDay) || Boolean(answersFor(checkInDay)?.sleepStart),
        asksDrinksOn,
        hasScoreConsent,
        quitDate,
        extrasTurnedOn,
        onboardingDay: completedAt ? checkInDayFor(new Date(completedAt)) : null,
      }),
    [asksDrinksOn, answersFor, checkInDay, completedAt, extrasTurnedOn, hasScoreConsent, health, quitDate, services, clockTick],
  )

  const doneAt = answersFor(checkInDay)?.doneAt ?? null
  const isDone = status === 'ready' && isCheckInDone(planNow(), answersFor, doneAt)

  const finish = useCallback(
    async (plan: CheckInPlan): Promise<CheckInFinish | false> => {
      const lookup = (day: string) => recordsRef.current.find((record) => record.day === day) ?? null
      if (answeredCount(plan, lookup) === 0) return false
      // Only an earlier Done makes this an edit (MF-17). Every card answered also counts as done for Home (4.2), but
      // the first Done of the day still opens the finished screen.
      const wasDone = (lookup(plan.checkInDay)?.doneAt ?? null) !== null
      const doneTime = services.now().toISOString()
      const isMarked = await commit({
        // In the morning only yesterday's cards may have an answer: today then gets its record here, as in the store.
        apply: (current) => {
          const marked = { ...emptyAnswers, id: '', updatedAt: doneTime, ...recordOf(current, plan.checkInDay), day: plan.checkInDay, doneAt: doneTime }
          return [...current.filter((record) => record.day !== plan.checkInDay), marked].sort((a, b) => a.day.localeCompare(b.day))
        },
        save: (store, _before, guard) => store.setDoneAt(plan.checkInDay, doneTime, guard),
        dropAfterErase: true,
      })
      if (!isMarked) return false
      // An older toast ("Saved to today.") goes.
      setToast(null)
      return wasDone || plan.checkInDay < checkInDayFor(services.now()) ? 'changed' : 'firstDone'
    },
    [commit, recordsRef, services],
  )

  // Weekly review answers join the score once the review store is open (weekly review section 10).
  const weeklyData = weekly?.status === 'ready' ? weekly.data : null

  // Recalculated after every saved tap and on every load, so today's answers count today (scoring spec 8).
  // `day` is the check-in day the score is for; `isNewDayLoading` while a new day's records are still being read.
  // `scoreUnder` scores the same records under another config, every input derived under it too (row 6, Hirao #472).
  const scored = useMemo((): { state: CheckInScoreState; day: string; isNewDayLoading: boolean; scoreUnder: ScoreUnder | null } => {
    const fallbackDay = dateKeys.at(-1) ?? checkInDayFor(services.now())
    if (!hasScoreConsent) return { state: { status: 'noConsent', isPaused: pauseReason !== null }, day: fallbackDay, isNewDayLoading: false, scoreUnder: null }
    if (status !== 'ready' || isQuitPlanUnread || areReadingsLoading) return { state: { status: 'loading' }, day: fallbackDay, isNewDayLoading: false, scoreUnder: null }
    // The day the loaded history ends on (the same as `today` once a new day's reload is in).
    const scoreDay = dateKeys.at(-1) ?? checkInDayFor(services.now())
    // Reading the ref is safe: the load sets loadedDay with setLoadedAt and the records, in the same render batch.
    const isNewDayLoading = loadedDay.current !== today && loadedAt !== null
    const context: CheckInScoringContext = {
      now: isNewDayLoading ? loadedAt : services.now(),
      country: services.region ?? '',
      dateKeys,
      setupDay,
      health,
      weekly: weeklyData ? weeklyScoringSources(weeklyData, scoreDay, answers.profile.heightCm) : undefined,
      quitPlan,
      tobaccoRow,
      readings,
    }
    const input = checkInScoringInputFor(answers, records, context)
    const scoreUnder: ScoreUnder = (config) => calculateScore(checkInScoringInputFor(answers, records, context, config), config).score
    return { state: { status: 'ready', result: calculateScore(input), input }, day: scoreDay, isNewDayLoading, scoreUnder }
  }, [answers, dateKeys, hasScoreConsent, pauseReason, health, isQuitPlanUnread, quitPlan, tobaccoRow, readings, areReadingsLoading, records, services, setupDay, status, weeklyData, today, loadedAt])
  const score = scored.state

  // RF-23 PR C, the score writer (docs/architecture/rf-23-score-snapshots-plan.md section 3). After each recalculation:
  // 1. Past days, once the weekly answers are in (past rows are final): once per load the days of the last 7 with no
  //    live row and yesterday (late Health for it), and every past day answered since the last write. Never on or
  //    before the Health import floor's day, never before onboarding, never a row from an older config. Weekly review
  //    answers that changed (a review filed late for a finished week) make the days that count them answered days
  //    (RF-113 1). Past days wait for this phone's first full pull when signed in (RF-113 2) and while Health is
  //    connected but returned nothing (RF-113 3): no past row is stored without the steps and sleep it should have.
  //    That Health wait ends after 3 loads over at least 2 days with Health still empty, counted on the phone so a
  //    restart keeps it, and starts again when Health returns data (RF-113 12); the other waits still apply.
  // 2. Then today's row from the score above, in its own step, so it is saved even when step 1 failed (the repository
  //    writes and queues nothing when it is unchanged or has no number).
  // A failed or skipped step 1 is tried again on the next recalculation; answered days stay pending until written, and a
  // missed day has no row, so a later load still finds it. Writes run in order on their own queue; a failure is logged
  // and never shown, because the check-in answers themselves were saved.
  // 3. Then the weekly score Home's trend compares with is read from the rows (scoreTrend.ts).
  // 4. Then the weight is read a second time in this load, once: the past days are saved, so only the newest one stays.
  // A past day that has a row keeps the areas of `areasPastDayKeeps`.
  // None of it runs while the quit plan's read failed (RF-123): a row is never stored without the plan as it is now. The
  // same for the saved readings, also for a write that already waits in the queue when they are read again.
  const snapshotStore = status === 'ready' ? (storeRef.current?.scoreSnapshots ?? null) : null
  const isWeeklySettled = weekly === null || weekly.status === 'ready'
  const snapshotSources = useRef({ answers, country: '', health, weeklyData, quitPlan, tobaccoRow, readings, setupDay, isWeeklySettled, mayReadHealth })
  snapshotSources.current = { answers, country: services.region ?? '', health, weeklyData, quitPlan, tobaccoRow, readings, setupDay, isWeeklySettled, mayReadHealth }
  const scoringSources = useCallback((): Omit<DayScoringSources, 'records'> => {
    const { answers: answersNow, country, health: healthNow, weeklyData: weeklyNow, quitPlan: planSource, tobaccoRow: rowNow, readings: readingsNow, setupDay: setupDayNow } = snapshotSources.current
    return { answers: answersNow, country, health: healthNow, weekly: weeklyNow, quitPlan: planSource, tobaccoRow: rowNow, readings: readingsNow, setupDay: setupDayNow }
  }, [])
  const snapshotQueue = useRef<Promise<void>>(Promise.resolve())
  const backfilledLoad = useRef<number | null>(null)
  // The load whose Health result was counted (RF-113 12), whether it was empty then, and whether past days may be written
  // despite empty Health.
  const healthCounted = useRef<{ load: number; isMissing: boolean; isWaitOver: Promise<boolean> } | null>(null)
  // The weekly review answers as the writer last saw them; a change marks the past days that count them (RF-113 1).
  const weeklySeen = useRef<WeeklyAnswerSaves | null>(null)
  const weeklyDataSeen = useRef<WeeklyScoringData | null>(null)
  // The weights and waists deleted since the past days were last written: Body is worked out again without them.
  const justDeleted = useRef<DeletedMeasures>(nothingDeleted)
  // The loads whose past days were written, and whose older weights were cleared after it.
  const pastDaysSavedLoad = useRef<number | null>(null)
  const weightsClearedLoad = useRef<number | null>(null)
  const readingsSeen = useRef<ReadingsForScore['readings'] | null>(null)
  // The weekly score, read after each writer pass (so a review day just backfilled is in it). Keyed by the load and the
  // review day: after a new load (an erase reload included), a new day or a changed review day it is pending again, so
  // an old comparison never shows.
  const reviewDays = useReviewDays()
  // Null while the review days aren't known: comparing with another day's score would be wrong.
  const reviewDayBefore = reviewDays.status === 'ready' ? lastReviewDayBefore(scored.day, reviewDays.history) : null
  const weeklyKey = `${loadCount}|${reviewDayBefore}`
  const [weeklyRead, setWeeklyRead] = useState<WeeklyRead | null>(null)
  // Bumped when the first full pull ends, so the rows it brought are read again (RF-113 14).
  const [firstPullTick, setFirstPullTick] = useState(0)
  useEffect(() => snapshotStore?.onFirstPullFinished(() => setFirstPullTick((tick) => tick + 1)), [snapshotStore])
  // Bumped when a queued backfill was thrown away for newer readings whose own pass is already queued without one.
  const [backfillTick, setBackfillTick] = useState(0)
  const weeklyRecalculation = useRef<WeeklyRecalculationCache['current']>(null)
  const weeklyStatus = weekly?.status ?? null
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!snapshotStore || scored.state.status !== 'ready' || scored.isNewDayLoading || isQuitPlanFailed || !areReadingsCurrent) return
    const store = storeRef.current
    if (!store) return
    const { result } = scored.state
    const day = scored.day
    const { isWeeklySettled: weeklySettled, weeklyData: weeklyNow, mayReadHealth: healthExpected, ...rest } = snapshotSources.current
    // RF-131: a score worked out from data an erase has deleted since is never stored. The oldest read counts:
    // the check-ins with Health, the onboarding answers, or the saved readings.
    const eraseCounts = [healthEraseCount, answersHealthEraseCount, readingsEraseCount].filter((count): count is number => count !== undefined)
    const guard: HealthEraseGuard = { unlessHealthErasedSince: eraseCounts.length > 0 ? Math.min(...eraseCounts) : undefined }
    if (weeklySettled && weeklyNow) {
      const saves = weeklyAnswerSaves(weeklyNow)
      if (weeklySeen.current) {
        for (const changedDay of daysAfterWeeklyChanges(weeklySeen.current, saves, day)) pastDaysAnswered.current.set(changedDay, (answerTick.current += 1))
      }
      weeklySeen.current = saves
      // Until the data without the weight is here, the day waits: it would be scored with the deleted one.
      const gone = goneWeightDays.current.filter((goneDay) => !weeklyNow.healthWeights.some((weight) => weight.day === goneDay))
      goneWeightDays.current = goneWeightDays.current.filter((goneDay) => !gone.includes(goneDay))
      for (const changedDay of gone.flatMap((goneDay) => pastDaysFrom(goneDay, day))) pastDaysAnswered.current.set(changedDay, (answerTick.current += 1))
      const deletedNow = weeklyDataSeen.current ? deletedMeasuresBetween(weeklyDataSeen.current, weeklyNow) : nothingDeleted
      weeklyDataSeen.current = weeklyNow
      justDeleted.current = {
        weightDays: [...justDeleted.current.weightDays, ...gone, ...deletedNow.weightDays],
        waistDays: [...justDeleted.current.waistDays, ...deletedNow.waistDays],
      }
    }
    const deleted = justDeleted.current
    const sources = { ...rest, weekly: weeklyNow && { ...weeklyNow, justDeleted: deleted } }
    if (rest.readings) {
      const now = rest.readings.readings
      if (readingsSeen.current) {
        for (const changedDay of daysAfterNewReadings(readingsSeen.current, now, day)) pastDaysAnswered.current.set(changedDay, (answerTick.current += 1))
      }
      readingsSeen.current = now
    }
    // False once the readings this score comes from are read again, failed to, or were replaced.
    const areReadingsStillCurrent = () => savedNow.current === null || (savedNow.current.status === 'ready' && savedNow.current.readings === rest.readings)
    const isHealthMissingNow = isHealthMissing(healthExpected, rest.health)
    const shouldBackfill = weeklySettled && backfilledLoad.current !== loadCount
    if (shouldBackfill) backfilledLoad.current = loadCount
    // Each answered day with the tick of its latest answer: a day answered again while it is written stays pending.
    const answered = weeklySettled ? [...pastDaysAnswered.current] : []
    const writePastDays = async (): Promise<boolean> => {
      if (!areReadingsStillCurrent()) return false
      // First, with every score: a changed answer gets today as its day even when no past day is written (RF-219).
      const answerChanges = await snapshotStore.noteAnswers(day, sources, guard)
      // Health data that came on a return ends the count even with no past day to write.
      const isHealthBack = healthCounted.current?.load === loadCount && healthCounted.current.isMissing && !isHealthMissingNow
      if (!shouldBackfill && answered.length === 0 && !isHealthBack) return true
      // Empty Health adds a load, Health with data resets. A retry in the same load doesn't count again, but a return to
      // the app can change the answer within a load (RF-190), and then it is counted anew. One load never adds more than
      // one: between two empty answers there is always data, which resets.
      if (healthExpected && (healthCounted.current?.load !== loadCount || healthCounted.current.isMissing !== isHealthMissingNow)) {
        const counted = isHealthMissingNow
          ? snapshotStore.noteHealthEmptyLoad(day)
          : snapshotStore.clearHealthEmptyLoads().then(() => true)
        healthCounted.current = {
          load: loadCount,
          isMissing: isHealthMissingNow,
          isWaitOver: counted.catch((error: unknown) => {
            // A count that can't be stored keeps the past days waiting; Health with data writes them anyway.
            logStorageFailure('checkIn', error)
            return !isHealthMissingNow
          }),
        }
      }
      // This waits for a later load, or for Health data read on a return to the app (RF-190); answered days stay pending.
      // After 3 loads over at least 2 days with Health still empty, they are written anyway (RF-113 12).
      if (isHealthMissingNow && !(await healthCounted.current?.isWaitOver)) return false
      const floor = await snapshotStore.pastDaysFloor()
      if (!floor.canWrite) return false
      const bounds = { today: day, onboardingDay: sources.setupDay, floorDay: floor.floorDay }
      const missed = shouldBackfill
        ? [...daysToBackfill(await snapshotStore.storedDays(addDays(day, -backfillDayCount), addDays(day, -1)), bounds), addDays(day, -1)]
        : []
      const past = pastDaysToRewrite([...missed, ...answered.map(([answeredDay]) => answeredDay)], bounds)
      if (past.length === 0) return true
      // Past days are scored from the stored check-ins, after any answer still being written.
      await localWrites.current.catch(() => undefined)
      await writePastScoreSnapshots(snapshotStore, past, { loadRecords: store.loadDays, sources, answerChanges, guard, isStillCurrent: areReadingsStillCurrent })
      return areReadingsStillCurrent()
    }
    // Not while a deleted weight still waits: the past days may need the older one.
    const clearOlderWeights = async () => {
      if (pastDaysSavedLoad.current !== loadCount || weightReadLoad.current !== loadCount) return
      await weightQueue.current
      const isDeletionWaiting = goneWeightDays.current.length > 0 || justDeleted.current.weightDays.length > 0
      if (!isMounted.current || isDeletionWaiting || weightsClearedLoad.current === loadCount) return
      weightsClearedLoad.current = loadCount
      await readWeight(true)
    }
    const retryLater = () => {
      if (!shouldBackfill || backfilledLoad.current !== loadCount) return
      backfilledLoad.current = null
      if (isMounted.current && savedNow.current?.status === 'ready' && !areReadingsStillCurrent()) setBackfillTick((tick) => tick + 1)
    }
    // Read once the weekly answers have loaded (or failed to): the backfill waits for them, and a read before it would
    // show the waiting line and then the trend.
    const readWeekly = async () => {
      if (weeklyStatus === 'loading' || reviewDayBefore === null) return
      const key = `${loadCount}|${reviewDayBefore}`
      let next: WeeklyScore | null = null
      try {
        next = await readWeeklyScore(snapshotStore, {
          day: reviewDayBefore,
          configVersion: result.configVersion,
          recalculate: async (pastDay, row) => {
            const answerChanges = await snapshotStore.noteAnswers(day, sources, guard)
            return scoreAgainForDay(pastDay, { ...sources, records: await store.loadDays(checkInHistoryFor(pastDay)) }, row, answerChanges)
          },
          // Past-day answers, weekly changes and pulls bump `answerTick`: the review day is scored again after them.
          cache: { key: `${key}|${answerTick.current}`, entry: weeklyRecalculation },
        })
      } catch (error) {
        // Without the row there is nothing to compare with: the waiting line, never a guessed trend.
        logStorageFailure('checkIn', error)
      }
      // A signed-in phone before its first full pull: the onboarding day is phone-only (today on a reinstall) and the
      // account's rows are not here yet, so the baseline start waits; offline it keeps waiting (RF-113 14). If the flag
      // can't be read, no wait.
      let firstPullPending = false
      try {
        firstPullPending = !(await snapshotStore.hasFinishedFirstPull())
      } catch (error) {
        logStorageFailure('checkIn', error)
      }
      let earliestDay: string | null = null
      try {
        earliestDay = await snapshotStore.earliestDay()
      } catch (error) {
        // Home falls back to the onboarding day (or the day after the floor).
        logStorageFailure('checkIn', error)
      }
      let eraseFloorDay: string | null = null
      try {
        eraseFloorDay = await snapshotStore.eraseFloorDay()
      } catch (error) {
        // As if no erase happened: the onboarding day, or an earlier row.
        logStorageFailure('checkIn', error)
      }
      if (!isMounted.current) return
      setWeeklyRead((current) =>
        current?.key === key &&
        current.earliestDay === earliestDay &&
        current.eraseFloorDay === eraseFloorDay &&
        current.firstPullPending === firstPullPending &&
        isSameWeeklyScore(current.weekly, next)
          ? current
          : { key, weekly: next, earliestDay, eraseFloorDay, firstPullPending },
      )
    }
    snapshotQueue.current = snapshotQueue.current
      .then(writePastDays)
      .then(
        (written) => {
          if (!written) {
            retryLater()
            return
          }
          for (const [answeredDay, tick] of answered) if (pastDaysAnswered.current.get(answeredDay) === tick) pastDaysAnswered.current.delete(answeredDay)
          if (!weeklySettled) return
          if (shouldBackfill) pastDaysSavedLoad.current = loadCount
          justDeleted.current = {
            weightDays: justDeleted.current.weightDays.filter((deletedDay) => !deleted.weightDays.includes(deletedDay)),
            waistDays: justDeleted.current.waistDays.filter((deletedDay) => !deleted.waistDays.includes(deletedDay)),
          }
        },
        (error: unknown) => {
          retryLater()
          logStorageFailure('checkIn', error)
        },
      )
      .then(async () => {
        if (!areReadingsStillCurrent()) return
        const hasNumber = result.score !== null
        const noteNumber = async () => {
          // Before the weekly answers are in, an area can be missing for a moment.
          if (weeklySettled) await snapshotStore.noteShownNumber(hasNumber, guard).catch((error: unknown) => logStorageFailure('checkIn', error))
        }
        // A number that is back is stored before the mark goes: if the save fails, the next start doesn't offer the old one.
        if (!hasNumber) await noteNumber()
        await snapshotStore.save(day, result, guard)
        if (hasNumber) await noteNumber()
      })
      .catch((error: unknown) => logStorageFailure('checkIn', error))
      .then(readWeekly)
      // Outside the queue: a slow health app never holds back a score.
      .then(() => void clearOlderWeights())
  }, [scored, snapshotStore, loadCount, reviewDayBefore, weeklyStatus, firstPullTick, goneWeightTick, isQuitPlanFailed, areReadingsCurrent, healthEraseCount, answersHealthEraseCount, readingsEraseCount, backfillTick, readWeight])

  // Without a snapshot store (no score yet, or a build without one) there is nothing to read: the waiting line.
  const lastWeeklyScore = useMemo(
    (): WeeklyScoreState =>
      !snapshotStore
        ? { status: 'ready', weekly: null }
        : weeklyRead?.key === weeklyKey
          ? { status: 'ready', weekly: weeklyRead.weekly }
          : { status: 'pending' },
    [snapshotStore, weeklyRead, weeklyKey],
  )
  const earliestScoreDay = useMemo(
    (): EarliestScoreDayState =>
      !snapshotStore
        ? { status: 'ready', day: null, eraseFloorDay: null }
        : weeklyRead?.key === weeklyKey && !weeklyRead.firstPullPending
          ? { status: 'ready', day: weeklyRead.earliestDay, eraseFloorDay: weeklyRead.eraseFloorDay }
          : { status: 'pending' },
    [snapshotStore, weeklyRead, weeklyKey],
  )

  const readPastScores = useCallback(
    async (fromDay: string, toDay: string): Promise<ReadonlyMap<string, number>> => {
      await snapshotQueue.current
      return snapshotStore ? snapshotStore.scoresBetween(fromDay, toDay) : new Map<string, number>()
    },
    [snapshotStore],
  )

  const requestFirstPull = useCallback(() => snapshotStore?.requestFirstPull(), [snapshotStore])

  // Row 6 (RF-113 item 8): today's score under the config before the current one, recalculated only with the score.
  // `isScoringUpdated` checks the previous version and the 7-day window first, so with only v1 nothing is rescored.
  const scoringUpdated = useMemo(() => {
    if (score.status !== 'ready' || !scored.scoreUnder) return false
    const previous = previousScoringConfigOf(currentScoringConfig, services.scoringConfigHistory)
    return isScoringUpdated({ score: score.result.score, scoreUnder: scored.scoreUnder, today: scored.day, current: currentScoringConfig, previous })
  }, [score, scored.day, scored.scoreUnder, services.scoringConfigHistory])

  const dismissToast = useCallback(() => setToast(null), [])
  const showToast = useCallback((next: CheckInToast, place: CheckInToastPlace = 'home') => {
    setToastPlace(place)
    setToast(next)
    // A new log is saved: the message about an earlier one goes.
    if (next === 'snapSaved') dismissLogNotSaved()
  }, [dismissLogNotSaved])
  // A reload reads today's check-in day again too: a dev seed can move the clock just before it (RF-23). On the same
  // day the value is unchanged, so React skips it and the load runs once, for the new attempt.
  const retry = useCallback(() => {
    setToday(checkInDayFor(services.now()))
    setAttempt((value) => value + 1)
  }, [services])

  return useMemo(
    () => ({ status, checkInDay, setupDay, quitDate, answersFor, asksDrinksOn, setLoggedAlcohol, planNow, isDone, answer, saveError, saveErrorNotice, finish, score, storedScore, lastWeeklyScore, earliestScoreDay, readPastScores, requestFirstPull, scoringUpdated, health, healthEraseCount, scoringSources, toast, toastPlace, showToast, dismissToast, logNotSaved, watchLogSave, moveLogNotSavedToHome, dismissLogNotSaved, retry }),
    [status, checkInDay, setupDay, quitDate, answersFor, asksDrinksOn, setLoggedAlcohol, planNow, isDone, answer, saveError, saveErrorNotice, finish, score, storedScore, lastWeeklyScore, earliestScoreDay, readPastScores, requestFirstPull, scoringUpdated, health, healthEraseCount, scoringSources, toast, toastPlace, showToast, dismissToast, logNotSaved, watchLogSave, moveLogNotSavedToHome, dismissLogNotSaved, retry],
  )
}
