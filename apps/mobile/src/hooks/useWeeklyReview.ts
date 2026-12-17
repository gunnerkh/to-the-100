import { strengthDaysForOnboardingAnswer, checkInDayFor } from '@tothe100/core-scoring'
import type { FocusInput, FocusRecord, PeriodicAnswer, PeriodicAnswerRecord, WeeklyAnswers, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { focusIdeaById, type TypicalDay } from '../consts'
import { focusSlotFor } from '../focusDays'
import { onboardingCheckInDay } from '../onboardingCheckIn'
import { canCalculateScore } from '../onboardingFlow'
import { emptyLocalState, isOnboardingFocusDue, onboardingStrengthWeekStart, type ReviewLocalState } from '../weeklyReview'
import type { HealthEraseGuard, WeeklyReviewSnapshot, WeeklyReviewStore } from '../weeklyReviewStore'
import { useExternalReload } from './useExternalReload'
import { useOnboarding } from './useOnboarding'
import { logStorageFailure } from '../storageFailureLog'

export type WeeklyReviewStatus = 'loading' | 'error' | 'ready'

export type WeeklyReviewContextValue = {
  status: WeeklyReviewStatus
  data: WeeklyReviewSnapshot
  // True after a write failed, until the next one succeeds.
  saveError: boolean
  // One answer at once (rule 2: every answer saves the moment it is given).
  answerWeek: (weekStart: string, answers: Partial<WeeklyAnswers>) => void
  savePeriodic: (answer: PeriodicAnswer) => void
  saveFocus: (focus: FocusInput) => Promise<void>
  markCompleted: (weekStart: string) => Promise<void>
  updateState: (update: (state: ReviewLocalState) => ReviewLocalState) => void
  setTypicalDay: (typicalDay: TypicalDay) => void
  retry: () => void
}

export const emptySnapshot: WeeklyReviewSnapshot = { weeks: [], periodic: [], focus: [], state: emptyLocalState, typicalDay: null }

// Null outside WeeklyReviewProvider, so the check-in works (and scores without weekly answers) on its own in tests.
export const WeeklyReviewContext = createContext<WeeklyReviewContextValue | null>(null)

export const useWeeklyReview = (): WeeklyReviewContextValue => {
  const value = useContext(WeeklyReviewContext)
  if (!value) throw new Error('useWeeklyReview must be used inside WeeklyReviewProvider')
  return value
}

export const useOptionalWeeklyReview = (): WeeklyReviewContextValue | null => useContext(WeeklyReviewContext)

const mergeWeek = (records: readonly WeeklyAnswersRecord[], weekStart: string, change: Partial<WeeklyAnswersRecord>, now: string) => {
  const current = records.find((record) => record.weekStart === weekStart)
  const next: WeeklyAnswersRecord = {
    id: '',
    weekStart,
    socialDays: null,
    callShare: null,
    strengthDays: null,
    sittingHours: null,
    tvHours: null,
    cigarettes: null,
    completedAt: null,
    ...current,
    ...change,
    updatedAt: now,
  }
  return [...records.filter((record) => record.weekStart !== weekStart), next].sort((a, b) => a.weekStart.localeCompare(b.weekStart))
}

const mergePeriodic = (records: readonly PeriodicAnswerRecord[], answer: PeriodicAnswer, now: string) => [
  { id: '', ...answer, updatedAt: now },
  ...records.filter((record) => !(record.answerType === answer.answerType && record.answeredOn === answer.answeredOn)),
]

const mergeFocus = (records: readonly FocusRecord[], focus: FocusInput, now: string) =>
  [...records.filter((record) => record.weekStart !== focus.weekStart), { id: '', ...focus, updatedAt: now }].sort((a, b) =>
    a.weekStart.localeCompare(b.weekStart),
  )

// Loads the review's answers once onboarding is finished and saves every answer at once, in order.
export const useWeeklyReviewState = (openStore: () => Promise<WeeklyReviewStore>): WeeklyReviewContextValue => {
  const { status: onboardingStatus, completed, completedAt, answers, answersHealthEraseCount, healthConsent, services } = useOnboarding()
  const [status, setStatus] = useState<WeeklyReviewStatus>('loading')
  const [data, setData] = useState<WeeklyReviewSnapshot>(emptySnapshot)
  const [saveError, setSaveError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const storeRef = useRef<WeeklyReviewStore | null>(null)
  const dataRef = useRef<WeeklyReviewSnapshot>(emptySnapshot)
  const writeQueue = useRef<Promise<void>>(Promise.resolve())
  const isReadyToLoad = onboardingStatus === 'ready' && completed
  const hasConsent = canCalculateScore(healthConsent)
  const onboardingStrength = answers.baseline.strengthDays
  const reviewDay = answers.rhythm.reviewDay
  const onboardingFocusAction = answers.focusAction

  const setAll = useCallback((next: WeeklyReviewSnapshot) => {
    dataRef.current = next
    setData(next)
  }, [])

  useEffect(() => {
    if (!isReadyToLoad) return undefined
    let isActive = true
    // MF-20: health erases heard during this load. The onboarding answers this load holds are from before an erase
    // (the erase clears them and the next load decides again), so after one this load writes nothing.
    let erases = 0
    let unsubscribeErase: (() => void) | undefined
    setStatus('loading')
    const load = async () => {
      try {
        const store = await openStore()
        if (!isActive) return
        unsubscribeErase = store.onHealthErased?.(() => {
          erases += 1
        })
        const mayWrite = () => isActive && erases === 0
        // RF-101: an erase is heard only after it commits, and one that finished before the listener was added is not
        // heard at all. So each write also checks, in its own transaction, the erase count read just before the
        // onboarding answers it writes from, and is skipped when an erase committed since. That count is older than
        // the store's (an erase between the two, during `openAppSync()` say, would leave the store's count current);
        // the store's is used only when onboarding does not read one (tests).
        const guard: HealthEraseGuard = { unlessHealthErasedSince: answersHealthEraseCount ?? store.healthEraseCount }
        const write = async (save: () => Promise<void>) => {
          if (mayWrite()) await save()
        }
        const today = checkInDayFor(services.now())
        let erasesRead = erases
        const read = async () => {
          erasesRead = erases
          return store.load(today)
        }
        let snapshot = await read()
        // H2: the onboarding strength answer counts as one answered week, stored once (health consent only).
        // The check-in day onboarding finished (04:00 boundary), as on Home and in useReviewToday (RF-53 follow-up).
        const onboardingDay = completedAt ? onboardingCheckInDay({ completedAt, now: services.now() }) : null
        if (mayWrite() && hasConsent && onboardingDay && !snapshot.state.onboardingStrengthWritten && onboardingStrength && onboardingStrength !== 'notSure') {
          const weekStart = onboardingStrengthWeekStart(onboardingDay, reviewDay)
          if (!snapshot.weeks.some((week) => week.weekStart === weekStart && week.strengthDays !== null)) {
            await write(() => store.saveWeeklyAnswers(weekStart, { strengthDays: strengthDaysForOnboardingAnswer(onboardingStrength) }, guard))
          }
          await write(() => store.saveState({ ...snapshot.state, onboardingStrengthWritten: true }, guard))
          snapshot = await read()
        }
        // RF-33: "Make it my focus" on screen 8 becomes a real focus row, once, the same way area detail saves one.
        const onboardingIdea = onboardingFocusAction ? focusIdeaById(onboardingFocusAction) : undefined
        if (mayWrite() && onboardingDay && onboardingIdea && !snapshot.state.onboardingFocusWritten) {
          if (isOnboardingFocusDue(snapshot.focus, today, onboardingDay)) {
            const { weekStart, countsFrom } = focusSlotFor(snapshot.focus, today)
            await write(() => store.saveFocus({ weekStart, pillar: onboardingIdea.pillar, action: onboardingIdea.id, progressDays: 0, dismissedPillars: [], countsFrom }, guard))
          }
          await write(() => store.saveState({ ...snapshot.state, onboardingFocusWritten: true }, guard))
          snapshot = await read()
        }
        // An erase after the last read: read again, so the rows it removed are never shown.
        while (isActive && erasesRead !== erases) snapshot = await read()
        if (!isActive) return
        storeRef.current = store
        setAll(snapshot)
        setStatus('ready')
      } catch (error) {
        // Logged in development builds only, without key material; release builds show the error state alone.
        logStorageFailure('weeklyReview', error)
        if (isActive) setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
      unsubscribeErase?.()
    }
  }, [isReadyToLoad, openStore, services, attempt, setAll, hasConsent, completedAt, onboardingStrength, reviewDay, onboardingFocusAction, answersHealthEraseCount])

  // Sync pulled weekly answers, periodic answers or focus from another phone: the review and Home's focus card
  // reload quietly, after any answer still being saved here.
  const loadToday = useCallback((store: WeeklyReviewStore) => store.load(checkInDayFor(services.now())), [services])
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites: writeQueue, load: loadToday, apply: setAll })

  const enqueue = useCallback(
    (write: (store: WeeklyReviewStore) => Promise<void>): Promise<void> => {
      const store = storeRef.current
      if (!store) return Promise.reject(new Error('Weekly review store is not open'))
      const next = writeQueue.current.then(() => write(store))
      writeQueue.current = next.then(
        () => setSaveError(false),
        async () => {
          setSaveError(true)
          try {
            setAll(await store.load(checkInDayFor(services.now())))
          } catch {
            // Keep what is on screen; the error line says the last answer wasn't saved.
          }
        },
      )
      return next
    },
    [services, setAll],
  )

  const nowIso = useCallback(() => services.now().toISOString(), [services])

  const answerWeek = useCallback(
    (weekStart: string, change: Partial<WeeklyAnswers>) => {
      setAll({ ...dataRef.current, weeks: mergeWeek(dataRef.current.weeks, weekStart, change, nowIso()) })
      void enqueue((store) => store.saveWeeklyAnswers(weekStart, change)).catch(() => undefined)
    },
    [enqueue, nowIso, setAll],
  )

  const markCompleted = useCallback(
    async (weekStart: string) => {
      const current = dataRef.current.weeks.find((week) => week.weekStart === weekStart)
      const completedTime = current?.completedAt ?? nowIso()
      setAll({ ...dataRef.current, weeks: mergeWeek(dataRef.current.weeks, weekStart, { completedAt: completedTime }, nowIso()) })
      await enqueue((store) => store.markCompleted(weekStart))
    },
    [enqueue, nowIso, setAll],
  )

  const savePeriodic = useCallback(
    (answer: PeriodicAnswer) => {
      setAll({ ...dataRef.current, periodic: mergePeriodic(dataRef.current.periodic, answer, nowIso()) })
      void enqueue((store) => store.savePeriodic(answer)).catch(() => undefined)
    },
    [enqueue, nowIso, setAll],
  )

  const saveFocus = useCallback(
    async (focus: FocusInput) => {
      setAll({ ...dataRef.current, focus: mergeFocus(dataRef.current.focus, focus, nowIso()) })
      await enqueue((store) => store.saveFocus(focus))
    },
    [enqueue, nowIso, setAll],
  )

  const updateState = useCallback(
    (update: (state: ReviewLocalState) => ReviewLocalState) => {
      const next = update(dataRef.current.state)
      if (next === dataRef.current.state) return
      setAll({ ...dataRef.current, state: next })
      void enqueue((store) => store.saveState(next)).catch(() => undefined)
    },
    [enqueue, setAll],
  )

  const setTypicalDay = useCallback(
    (typicalDay: TypicalDay) => {
      setAll({ ...dataRef.current, typicalDay })
      void enqueue((store) => store.setTypicalDay(typicalDay)).catch(() => undefined)
    },
    [enqueue, setAll],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(
    () => ({ status, data, saveError, answerWeek, savePeriodic, saveFocus, markCompleted, updateState, setTypicalDay, retry }),
    [status, data, saveError, answerWeek, savePeriodic, saveFocus, markCompleted, updateState, setTypicalDay, retry],
  )
}
