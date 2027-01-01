import { calculateScore, checkInDayFor, currentScoringConfig, previousScoringConfigOf, type ScoreResult, type ScoringInput } from '@tothe100/core-scoring'
import { readHealthCoverageReport, type HealthCoverageReport } from '@tothe100/platform-health'
import { healthSaveRefusalOf, isHealthErasedError, type CheckInAnswers, type CheckInRecord, type ScoreChange } from '@tothe100/platform-storage'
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
import { weeklyScoringSources } from '../weeklyReviewScore'
import { useLogNotSaved, type LogNotSavedState } from './useLogNotSaved'
import { useExternalReload } from './useExternalReload'
import { useHealthOnReturn } from './useHealthOnReturn'
import { useOnboarding } from './useOnboarding'
import type { Notice } from './useReadOnShow'
import { useReviewDays } from './useReviewDays'
import { falseUnlessRefused, useStoredAnswers, type AnswersRead } from './useStoredAnswers'
import { useOptionalWeeklyReview } from './useWeeklyReview'
import { useOptionalQuitPlan } from './useQuitPlan'
import { useSavedReadings } from './useSavedReadings'
import type { ScoringQuitPlan } from '../quitPlan'
import { logStorageFailure } from '../storageFailureLog'
import {
  daysAfterWeeklyChanges,
  daysToFollow,
  followDeletions,
  pastDaysFrom,
  pastDaysToRewrite,
  scoreAgainForDay,
  weeklyAnswerSaves,
  writePastScoreSnapshots,
  type DayScoringSources,
  type ScoreSnapshotStore,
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
// `day` is the check-in day it is for: after 04:00 still the day before, until the new day is read.
export type CheckInScoreState =
  | { status: 'loading' }
  | { status: 'noConsent'; isPaused: boolean }
  | { status: 'ready'; result: ScoreResult; input?: ScoringInput; day?: string }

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
  // Resolves false when nothing was stored. Rejects only when the health agreement refused alcohol or smoke-free (`healthSaveRefusalOf`).
  answer: (day: string, change: AnswersPatch | AnswersChange, options?: { dropIfErasedSince?: number }) => Promise<boolean>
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

// Weekly answers that changed without being given on this phone, and the past days they count on.
// `tick`: when it was seen (`answerTick`). `endedPulls`: how many first full downloads had ended by then.
type ArrivedChange = { days: readonly string[]; tick: number; endedPulls: number }

// What the score writer read after its pass: the weekly score and Home's baseline inputs (RF-113 14).
type WeeklyRead = { key: string; weekly: WeeklyScore | null; earliestDay: string | null; eraseFloorDay: string | null; firstPullPending: boolean }

export const useCheckIn = (): CheckInContextValue => {
  const value = useContext(CheckInContext)
  if (!value) throw new Error('useCheckIn must be used inside CheckInProvider')
  return value
}

const answerKeys = Object.keys(emptyAnswers) as (keyof CheckInAnswers)[]

// Same rules as the repository: clearing every answer makes the day not done again, and a night that had times and has none
// now was cleared.
const applyPatch = (record: CheckInRecord | undefined, day: string, patch: AnswersPatch, now: string): CheckInRecord => {
  const { sleepCleared, ...before }: CheckInRecord = record ?? { ...emptyAnswers, id: '', doneAt: null, day, updatedAt: now }
  const answered = { ...before, ...patch, day, updatedAt: now }
  const hadTimes = before.sleepStart !== null || before.sleepEnd !== null || sleepCleared === true
  const isCleared = hadTimes && answered.sleepStart === null && answered.sleepEnd === null
  const next: CheckInRecord = isCleared ? { ...answered, sleepCleared: true } : answered
  return answerKeys.every((key) => next[key] === null) ? { ...next, doneAt: null } : next
}

const recordOf = (records: readonly CheckInRecord[], day: string) => records.find((record) => record.day === day)

const changesAnything = (answers: CheckInAnswers, patch: AnswersPatch): boolean =>
  answerKeys.some((key) => patch[key] !== undefined && JSON.stringify(patch[key]) !== JSON.stringify(answers[key]))

const noRecords: CheckInRecord[] = []
// The wait before weekly answers that could not be read after the first full download are read again.
const weeklyReadRetryMs = 1000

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
  const [hasFoodBefore, setHasFoodBefore] = useState(false)
  // The newest lookup of `hasFoodBefore`, and the first loaded day it is for. An older one that ends later is dropped.
  const foodLookup = useRef<{ before: string | undefined }>({ before: undefined })
  // Sync changed the check-ins during a load, before `useExternalReload` listened.
  const hasMissedChange = useRef(false)
  // This phone's first full download (RF-113 2). What it brings is what the account already had, so it marks no past day
  // (scoring spec 8.1). It can end before or after the weekly answers are read again, so `endedPulls` counts each end as it
  // is heard, and `pullsInWeekly` the ends the weekly answers on screen are known to be read after.
  const endedPulls = useRef(0)
  const [firstPullTick, setFirstPullTick] = useState(0)
  const [pullsInWeekly, setPullsInWeekly] = useState(0)
  const stopHearingPulls = useRef<(() => void) | undefined>(undefined)
  const hearFirstPullEnd = useCallback((snapshots: ScoreSnapshotStore | null | undefined) => {
    // The new listener first, so no end falls in between.
    const stop = snapshots?.onFirstPullFinished(() => {
      endedPulls.current += 1
      setFirstPullTick(endedPulls.current)
    })
    stopHearingPulls.current?.()
    stopHearingPulls.current = stop
  }, [])
  useEffect(() => () => stopHearingPulls.current?.(), [])
  // The day the records were last loaded for: a new day reloads them quietly, without the loading state.
  const loadedDay = useRef<string | null>(null)
  // The time that load used. Until the new day's records are in, the score keeps it, so the old records are never
  // scored as if they were the new day's (Hirao's review of MF-18, 5).
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)
  // Counts successful loads: the score writer scores yesterday again once per load (a reload after an erase included).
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
    let unsubscribeChanges: (() => void) | undefined
    const isNewDay = loadedDay.current !== null && loadedDay.current !== today
    // A new day reloads quietly, unless the error screen is up: then retry() shows loading (Hirao's #427 review).
    // So does a new answer to the health agreement, or an open check-in would close while it is being filled in.
    const before = loadedAgreement.current
    loadedAgreement.current = { hasScoreConsent, mayReadHealth }
    const isOnlyNewAgreement = before.hasScoreConsent !== hasScoreConsent && before.mayReadHealth === mayReadHealth
    // Also with a connected health app, whose data is then no longer read. After a new "yes" it is: a score without it mustn't show.
    const isAgreementStopped = before.hasScoreConsent && !hasScoreConsent
    const isQuietReload = (isNewDay && statusRef.current !== 'error') || ((isOnlyNewAgreement || isAgreementStopped) && statusRef.current === 'ready')
    if (!isQuietReload) {
      setStatus('loading')
      // Read again below: an erase may have removed the rows.
      setStoredScore(null)
    }
    const load = async () => {
      try {
        const store = await openStore()
        if (!isActive) return
        // Before anything is read: the first full download can end during this load.
        hearFirstPullEnd(store.scoreSnapshots)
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
        // From before the first read, as in useWeeklyReview: `useExternalReload` takes over once this is ready.
        unsubscribeChanges = store.onExternalChange?.(() => {
          hasMissedChange.current = true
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
            else if (healthSaveRefusalOf(error) === null) logStorageFailure('checkIn', error)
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
        let isFoodLoggedBefore = false
        let writes: Promise<void> | null = null
        // Only while this load is active: a newer one shares `hasMissedChange`.
        const isOutdated = () => isActive && (localWrites.current !== writes || hasMissedChange.current)
        const readHistory = async () => {
          do {
            hasMissedChange.current = false
            writes = localWrites.current
            await writes.catch(() => undefined)
            now = services.now()
            loaded = await store.loadDays(keys)
            // Only the words on the Food page depend on it, so a failed read doesn't stop the check-in.
            isFoodLoggedBefore =
              (await store.hasFoodBefore?.(keys[0]!).catch((error: unknown) => {
                logStorageFailure('checkIn', error)
                return false
              })) ?? false
          } while (isOutdated())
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
        // The Health read is a wait too: an answer given or pulled during it means reading the days again (not Health).
        if (isOutdated()) await readHistory()
        if (!isActive) return
        storeRef.current = store
        loadedDay.current = today
        setLoadedAt(now)
        setFirstCheckInDay(firstDay)
        foodLookup.current = { before: keys[0] }
        setHasFoodBefore(isFoodLoggedBefore)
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
      unsubscribeChanges?.()
    }
  }, [isReadyToLoad, hasScoreConsent, mayReadHealth, healthAccessVersion, openStore, services, attempt, setStored, storeRef, localWrites, today, update])

  // The latest weight from the health app (RF-234). What it saves comes back with the weekly review's data, also that a
  // weight is gone. One reading at a time.
  const weightQueue = useRef<Promise<void>>(Promise.resolve())
  const readWeight = useCallback(
    (arePastDaysSaved: boolean): Promise<void> => {
      weightQueue.current = weightQueue.current
        .then(async () => {
          await services.readLatestWeight?.({ arePastDaysSaved, mayRead: mayReadHealth })
        })
        .catch((error: unknown) => logStorageFailure('checkIn', error))
      return weightQueue.current
    },
    [services, mayReadHealth],
  )
  // Once per load, and only once the weekly review listens for changes. Older weights stay until the past days are saved. Also
  // when the health app was never connected: older weights still have to go, and `readLatest` then doesn't ask it (RF-279).
  const weightReadLoad = useRef(0)
  const isWeeklyLoading = weekly?.status === 'loading'
  useEffect(() => {
    if (loadCount === weightReadLoad.current || isWeeklyLoading || !hasScoreConsent) return
    weightReadLoad.current = loadCount
    void readWeight(false)
  }, [loadCount, isWeeklyLoading, hasScoreConsent, readWeight])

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
      // A first download brings the days before the loaded ones too.
      const { before } = foodLookup.current
      if (before === undefined) return
      const lookup = { before }
      foodLookup.current = lookup
      void storeRef.current
        ?.hasFoodBefore?.(before)
        .then((isLoggedBefore) => {
          if (foodLookup.current === lookup) setHasFoodBefore(isLoggedBefore)
        })
        .catch((error: unknown) => logStorageFailure('checkIn', error))
    },
    [setStored, storeRef],
  )
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites, hasMissedChange, load: readStored, apply: applyPulled })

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
      return commit({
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
      }).catch(falseUnlessRefused)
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
  const scored = useMemo((): { state: CheckInScoreState; day: string; records: readonly CheckInRecord[]; isNewDayLoading: boolean; scoreUnder: ScoreUnder | null } => {
    const fallbackDay = dateKeys.at(-1) ?? checkInDayFor(services.now())
    if (!hasScoreConsent) return { state: { status: 'noConsent', isPaused: pauseReason !== null }, day: fallbackDay, records, isNewDayLoading: false, scoreUnder: null }
    if (status !== 'ready' || isQuitPlanUnread || areReadingsLoading) return { state: { status: 'loading' }, day: fallbackDay, records, isNewDayLoading: false, scoreUnder: null }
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
      hasFoodBefore,
      weekly: weeklyData ? weeklyScoringSources(weeklyData, scoreDay, answers.profile.heightCm) : undefined,
      quitPlan,
      tobaccoRow,
      readings,
    }
    const input = checkInScoringInputFor(answers, records, context)
    const scoreUnder: ScoreUnder = (config) => calculateScore(checkInScoringInputFor(answers, records, context, config), config).score
    return { state: { status: 'ready', result: calculateScore(input), input, day: scoreDay }, day: scoreDay, records, isNewDayLoading, scoreUnder }
  }, [answers, dateKeys, hasScoreConsent, pauseReason, health, hasFoodBefore, isQuitPlanUnread, quitPlan, tobaccoRow, readings, areReadingsLoading, records, services, setupDay, status, weeklyData, today, loadedAt])
  const score = scored.state

  // RF-23 PR C and RF-223, the score writer (the rules: scoreSnapshots.ts). After each recalculation:
  // 1. Past days that have a row, once the weekly answers are in: yesterday once per load (late Health for it), every past
  //    day answered since the last write, the days that count a changed weekly answer (RF-113 1), and the days of the stored
  //    list: late readings, and deleted readings, weights, waists and sleep times. They wait for this phone's first full pull
  //    when signed in (RF-113 2) and for the Health import floor.
  // 2. Then today's row from the score above, in its own step, so it is written even when step 1 failed.
  // 3. Only when both worked, the followed changes go from the stored list. The list comes with the weekly data and with the
  //    readings, each read before its rows; a pass uses the entries that are still stored. Cleared sleep times
  //    belong to the check-ins: `clearedNights`.
  // A failed or skipped step 1 is tried again on the next recalculation; answered days stay pending until written. Writes run
  // in order on their own queue; a failure is logged and never shown, because the check-in answers themselves were saved.
  // When the health agreement stopped counting (RF-250), the first refused write means that the whole pass isn't finished: the
  // list, the answered days and the older weights stay as they were, for the first pass after a "yes".
  // 4. Then the weekly score Home's trend compares with is read from the rows (scoreTrend.ts).
  // 5. Then the weight is read a second time in this load, once: the past days are saved, so only the newest one stays.
  // None of it runs while the quit plan's read failed (RF-123): a row is never stored without the plan as it is now. The
  // same for the saved readings, also for a write that already waits in the queue when they are read again.
  const snapshotStore = status === 'ready' ? (storeRef.current?.scoreSnapshots ?? null) : null
  const isWeeklySettled = weekly === null || weekly.status === 'ready'
  const snapshotSources = useRef({ answers, country: '', health, weeklyData, quitPlan, tobaccoRow, readings, setupDay, isWeeklySettled })
  snapshotSources.current = { answers, country: services.region ?? '', health, weeklyData, quitPlan, tobaccoRow, readings, setupDay, isWeeklySettled }
  const scoringSources = useCallback((): Omit<DayScoringSources, 'records'> => {
    const { answers: answersNow, country, health: healthNow, weeklyData: weeklyNow, quitPlan: planSource, tobaccoRow: rowNow, readings: readingsNow, setupDay: setupDayNow } = snapshotSources.current
    return { answers: answersNow, country, health: healthNow, weekly: weeklyNow, quitPlan: planSource, tobaccoRow: rowNow, readings: readingsNow, setupDay: setupDayNow }
  }, [])
  const snapshotQueue = useRef<Promise<void>>(Promise.resolve())
  const yesterdayLoad = useRef<number | null>(null)
  // The weekly review answers as the writer last saw them; a change marks the past days that count them (RF-113 1).
  const weeklySeen = useRef<WeeklyAnswerSaves | null>(null)
  // The loads whose past days were written, and whose older weights were cleared after it.
  const pastDaysSavedLoad = useRef<number | null>(null)
  const weightsClearedLoad = useRef<number | null>(null)
  // The last changes followed from the stored list: a change of them means the review day is worked out again too.
  const followedChanges = useRef('')
  // The weekly score, read after each writer pass (so a review day just scored again is in it). Keyed by the load and the
  // review day: after a new load (an erase reload included), a new day or a changed review day it is pending again, so
  // an old comparison never shows.
  const weeklyStatus = weekly?.status ?? null
  const takeAnsweredFrom = weekly?.takeAnsweredFrom
  const reviewDays = useReviewDays()
  // Null while the review days aren't known: comparing with another day's score would be wrong.
  const reviewDayBefore = reviewDays.status === 'ready' ? lastReviewDayBefore(scored.day, reviewDays.history) : null
  const weeklyKey = `${loadCount}|${reviewDayBefore}`
  const [weeklyRead, setWeeklyRead] = useState<WeeklyRead | null>(null)
  // The weekly answers once more after the first full download ended: past days wait for them. `firstPullTick` also makes the
  // writer read the rows it brought (RF-113 14). A read that failed is tried again: until one works, past days keep waiting
  // (RF-247).
  const readWeeklyAgain = weekly?.reload
  const [weeklyReadTry, setWeeklyReadTry] = useState(0)
  useEffect(() => {
    if (firstPullTick === pullsInWeekly || weeklyStatus === 'loading' || weeklyStatus === 'error') return undefined
    let isActive = true
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    void Promise.resolve(readWeeklyAgain ? readWeeklyAgain() : true).then((isRead) => {
      if (!isActive) return
      if (isRead) setPullsInWeekly(firstPullTick)
      else retryTimer = setTimeout(() => setWeeklyReadTry((count) => count + 1), weeklyReadRetryMs)
    })
    return () => {
      isActive = false
      clearTimeout(retryTimer)
    }
  }, [firstPullTick, pullsInWeekly, weeklyStatus, readWeeklyAgain, weeklyReadTry])
  // The ends the writer has taken over in `weeklySeen`.
  const pullsSeen = useRef(0)
  // Changed weekly answers this phone didn't give, until it is known that the first full download didn't bring them.
  const arrivedChanges = useRef<readonly ArrivedChange[]>([])
  // Bumped when a queued pass was thrown away for newer readings whose own pass is already queued without yesterday.
  const [yesterdayTick, setYesterdayTick] = useState(0)
  const weeklyRecalculation = useRef<WeeklyRecalculationCache['current']>(null)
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
    const { isWeeklySettled: weeklySettled, weeklyData: weeklyNow, ...rest } = snapshotSources.current
    // RF-131: a score worked out from data an erase has deleted since is never stored. The oldest read counts:
    // the check-ins with Health, the onboarding answers, or the saved readings.
    const eraseCounts = [healthEraseCount, answersHealthEraseCount, readingsEraseCount].filter((count): count is number => count !== undefined)
    const guard: HealthEraseGuard = { unlessHealthErasedSince: eraseCounts.length > 0 ? Math.min(...eraseCounts) : undefined }
    if (weeklySettled && weeklyNow) {
      for (const from of takeAnsweredFrom?.() ?? []) {
        for (const changedDay of pastDaysFrom(from, day)) pastDaysAnswered.current.set(changedDay, (answerTick.current += 1))
      }
      const saves = weeklyAnswerSaves(weeklyNow)
      const changedDays = weeklySeen.current ? daysAfterWeeklyChanges(weeklySeen.current, saves, day) : []
      // Not when the download ended since: these are what it brought.
      if (changedDays.length > 0 && pullsSeen.current === endedPulls.current) {
        arrivedChanges.current = [...arrivedChanges.current, { days: changedDays, tick: (answerTick.current += 1), endedPulls: endedPulls.current }]
      }
      weeklySeen.current = saves
    }
    if (weeklySettled) pullsSeen.current = pullsInWeekly
    const isWeeklyBehindPull = () => pullsInWeekly !== endedPulls.current
    const sources = { ...rest, weekly: weeklyNow }
    // False once the readings this score comes from are read again, failed to, or were replaced.
    const areReadingsStillCurrent = () => savedNow.current === null || (savedNow.current.status === 'ready' && savedNow.current.readings === rest.readings)
    const scoresYesterday = weeklySettled && yesterdayLoad.current !== loadCount
    if (scoresYesterday) yesterdayLoad.current = loadCount
    // Late readings, and deleted readings, weights, waists and sleep times still to follow, set at the start of the pass.
    let changes: readonly ScoreChange[] = []
    // Those that can take something away: not a night that has times again.
    let deletions: readonly ScoreChange[] = []
    // Until the answers moved out of the setup answers are in the weekly ones, an area can be missing for a moment.
    // Also when that can't be read.
    let isBehindCopy = true
    // Each answered day with the tick of its latest answer: a day answered again while it is written stays pending.
    const answered = weeklySettled ? [...pastDaysAnswered.current] : []
    const arrived = arrivedChanges.current
    // Marks the days of `arrived`, unless the first full download brought them.
    const markArrivedChanges = async () => {
      if (arrived.length === 0) return
      const isPullFinished = await snapshotStore.hasFinishedFirstPull()
      const waiting = arrived.filter((change) => arrivedChanges.current.includes(change))
      arrivedChanges.current = arrivedChanges.current.filter((change) => !arrived.includes(change))
      if (!isPullFinished) return
      for (const { days, tick, endedPulls: endsThen } of waiting) {
        if (endsThen !== endedPulls.current) continue
        for (const changedDay of days) {
          if ((pastDaysAnswered.current.get(changedDay) ?? 0) < tick) pastDaysAnswered.current.set(changedDay, tick)
          answered.push([changedDay, tick])
        }
      }
    }
    const writePastDays = async (): Promise<boolean> => {
      await markArrivedChanges()
      if (isWeeklyBehindPull() || !areReadingsStillCurrent()) return false
      isBehindCopy = await snapshotStore.isBehindSetupCopy(weeklyNow)
      if (isBehindCopy) return false
      if (weeklySettled) {
        const listed = await snapshotStore.keepStoredChanges([...(weeklyNow?.scoreChanges ?? []), ...(rest.readings?.scoreChanges ?? [])])
        await localWrites.current.catch(() => undefined)
        const nights = await snapshotStore.clearedNights(day, scored.records, store.loadDays)
        changes = [...listed, ...nights.changes]
        deletions = [...listed, ...nights.cleared]
        if (changes.length > 0) followedChanges.current = changes.map(({ kind, day: from, token }) => `${kind} ${from} ${token}`).join()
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
      await localWrites.current.catch(() => undefined)
      const written = await writePastScoreSnapshots(snapshotStore, past, { loadRecords: store.loadDays, sources, answerChanges, today: day, changes: deletions, guard, isStillCurrent: areReadingsStillCurrent })
      return written !== null && areReadingsStillCurrent()
    }
    // Not while a deleted weight still waits: the past days may need the older one.
    const clearOlderWeights = async () => {
      if (pastDaysSavedLoad.current !== loadCount || weightReadLoad.current !== loadCount) return
      await weightQueue.current
      const isDeletionWaiting = await snapshotStore.isWeightDeletionWaiting().catch((error: unknown) => {
        logStorageFailure('checkIn', error)
        return true
      })
      if (!isMounted.current || isDeletionWaiting || weightsClearedLoad.current === loadCount) return
      weightsClearedLoad.current = loadCount
      await readWeight(true)
    }
    const retryLater = () => {
      if (!scoresYesterday || yesterdayLoad.current !== loadCount) return
      yesterdayLoad.current = null
      if (isMounted.current && savedNow.current?.status === 'ready' && !areReadingsStillCurrent()) setYesterdayTick((tick) => tick + 1)
    }
    // The past days were written, then today's score was refused.
    const reopenPastDays = () => {
      for (const [answeredDay, tick] of answered) if (!pastDaysAnswered.current.has(answeredDay)) pastDaysAnswered.current.set(answeredDay, tick)
      if (scoresYesterday && pastDaysSavedLoad.current === loadCount) pastDaysSavedLoad.current = null
      retryLater()
    }
    // Read once the weekly answers have loaded (or failed to): the past days wait for them, and a read before they
    // are written could show an old comparison.
    const readWeekly = async () => {
      if (weeklyStatus === 'loading' || reviewDayBefore === null) return
      const key = `${loadCount}|${reviewDayBefore}`
      let next: WeeklyScore | null = null
      try {
        next = await readWeeklyScore(snapshotStore, {
          day: reviewDayBefore,
          configVersion: result.configVersion,
          recalculate: async (pastDay, row) => {
            // Refused (RF-250): nothing to compare with until the agreement is read again.
            const answerChanges = await snapshotStore.noteAnswers(day, sources, guard)
            if (answerChanges === null) return null
            const followed = followDeletions(sources, deletions, pastDay, await snapshotStore.isOwnRow(row))
            return scoreAgainForDay(pastDay, { ...followed, records: await store.loadDays(checkInHistoryFor(pastDay)) }, row, answerChanges, day)
          },
          // Past-day answers, weekly changes and pulls bump `answerTick`: the review day is scored again after them.
          cache: { key: `${key}|${answerTick.current}|${followedChanges.current}`, entry: weeklyRecalculation },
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
        (isWritten) => {
          if (!isWritten) {
            retryLater()
            return false
          }
          for (const [answeredDay, tick] of answered) if (pastDaysAnswered.current.get(answeredDay) === tick) pastDaysAnswered.current.delete(answeredDay)
          if (weeklySettled && scoresYesterday) pastDaysSavedLoad.current = loadCount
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
          { health: rest.health, records: scored.records, changes: deletions, isStillLoading: !weeklySettled || isBehindCopy, isStillCurrent: areReadingsStillCurrent },
          guard,
        )
        if (outcome === 'refused') {
          if (arePastDaysWritten) reopenPastDays()
          return
        }
        if (outcome !== null && arePastDaysWritten) await snapshotStore.clearChanges(changes)
      })
      .catch((error: unknown) => logStorageFailure('checkIn', error))
      .then(readWeekly)
      // Outside the queue: a slow health app never holds back a score.
      .then(() => void clearOlderWeights())
  }, [scored, snapshotStore, loadCount, reviewDayBefore, weeklyStatus, firstPullTick, pullsInWeekly, takeAnsweredFrom, isQuitPlanFailed, areReadingsCurrent, healthEraseCount, answersHealthEraseCount, readingsEraseCount, yesterdayTick, readWeight])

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
