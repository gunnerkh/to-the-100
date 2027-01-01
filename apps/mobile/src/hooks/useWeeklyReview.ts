import { strengthDaysForOnboardingAnswer, checkInDayFor } from '@tothe100/core-scoring'
import { healthSaveRefusalOf, isHealthErasedError } from '@tothe100/platform-storage'
import type { FocusInput, FocusRecord, PeriodicAnswer, PeriodicAnswerRecord, WeeklyAnswers, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { focusIdeaById, type TypicalDay } from '../consts'
import { focusSlotFor } from '../focusDays'
import { onboardingCheckInDay } from '../onboardingCheckIn'
import { canCalculateScore } from '../onboardingFlow'
import { emptyLocalState, isOnboardingFocusDue, onboardingStrengthWeekStart, weekChangeFor, withItemAnswer, type ItemAnswer, type ReviewLocalState } from '../weeklyReview'
import { weekCountsFrom } from '../scoreSnapshots'
import type { HealthEraseGuard, WeeklyReviewSnapshot, WeeklyReviewStore } from '../weeklyReviewStore'
import { useExternalReload } from './useExternalReload'
import { useOnboarding } from './useOnboarding'
import type { Notice } from './useReadOnShow'
import { useReviewDays } from './useReviewDays'
import { falseUnlessRefused, useStoredAnswers } from './useStoredAnswers'
import { logStorageFailure } from '../storageFailureLog'

export type WeeklyReviewStatus = 'loading' | 'error' | 'ready'

export type WeeklyReviewContextValue = {
  status: WeeklyReviewStatus
  data: WeeklyReviewSnapshot
  // True after a write failed, until the next one succeeds.
  saveError: boolean
  // The last failed save: a new one each time an answer isn't saved.
  saveErrorNotice: Notice | null
  // One answer at once (rule 2: every answer saves the moment it is given). Resolves false when it could not be saved,
  // and rejects like `savePeriodic`; a change that only clears is never refused.
  // `typedAtEraseCount`: for a typed number, the health erase count from when its field opened. It is dropped after an
  // erase since then, which is no failed save, so it resolves true (RF-168); a tap is a new answer and is saved (RF-165).
  answerWeek: (weekStart: string, answers: Partial<WeeklyAnswers>, typedAtEraseCount?: number) => Promise<boolean>
  // Resolves true once stored; false when it could not be saved, or was typed before a health erase and is dropped.
  // Rejects only when the health agreement refused it: `healthSaveRefusalOf` says why (RF-250).
  savePeriodic: (answer: PeriodicAnswer, typedAtEraseCount?: number) => Promise<boolean>
  // Deletes one weight or waist here and in the account, and reads the answers again. False: it is still there.
  deletePeriodic: (answer: PeriodicAnswerRecord) => Promise<boolean>
  // The first days the answers given on this phone count on, since the last call: they are followed also while the first
  // full download runs, unlike what it brings. Left out: not told apart (tests).
  takeAnsweredFrom?: () => readonly string[]
  // Reads the stored answers again, after a change made outside this hook. False: they could not be read.
  reload: () => Promise<boolean>
  // One WHO-5 or purpose statement: the draft, and the full answer once every statement has one. Rejects like `savePeriodic`.
  answerItem: (answer: ItemAnswer) => Promise<boolean>
  saveFocus: (focus: FocusInput) => Promise<void>
  // The health erase count of the answers in `data`. The review keeps the one it opened with, for `saveWeek`.
  eraseCountNow: () => number | undefined
  // "Save my week": next week's focus, then the review marked done. Resolves false, with nothing saved, when a health
  // erase came after the review opened with `openedAtEraseCount`: its focus comes from the old answers, also when the
  // answers in `data` are new by now (RF-165).
  saveWeek: (weekStart: string, focus: FocusInput | null, openedAtEraseCount: number | undefined) => Promise<boolean>
  // After a health erase `update` runs again on the state read after it. `isAppMade`: not something the person did just
  // now, so it is dropped instead (RF-165).
  updateState: (update: (state: ReviewLocalState) => ReviewLocalState, options?: { isAppMade?: boolean }) => void
  // Resolves true once stored. Rejects like `savePeriodic`.
  setTypicalDay: (typicalDay: TypicalDay) => Promise<boolean>
  retry: () => void
}

export const emptySnapshot: WeeklyReviewSnapshot = { weeks: [], periodic: [], healthWeights: [], replacedHealthWeightDays: [], deletedHealthWeightDays: [], scoreChanges: [], focus: [], state: emptyLocalState, typicalDay: null }

// Null outside WeeklyReviewProvider, so the check-in works (and scores without weekly answers) on its own in tests.
export const WeeklyReviewContext = createContext<WeeklyReviewContextValue | null>(null)

export const useWeeklyReview = (): WeeklyReviewContextValue => {
  const value = useContext(WeeklyReviewContext)
  if (!value) throw new Error('useWeeklyReview must be used inside WeeklyReviewProvider')
  return value
}

export const useOptionalWeeklyReview = (): WeeklyReviewContextValue | null => useContext(WeeklyReviewContext)

const dropSince = (typedAtEraseCount: number | undefined) => (typedAtEraseCount === undefined ? false : { since: typedAtEraseCount })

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

const isSameRecord = (a: PeriodicAnswerRecord, b: PeriodicAnswerRecord) =>
  a.id !== '' && b.id !== '' ? a.id === b.id : a.answerType === b.answerType && a.answeredOn === b.answeredOn && a.value === b.value

const mergeFocus = (records: readonly FocusRecord[], focus: FocusInput, now: string) =>
  [...records.filter((record) => record.weekStart !== focus.weekStart), { id: '', ...focus, updatedAt: now }].sort((a, b) =>
    a.weekStart.localeCompare(b.weekStart),
  )

// Loads the review's answers once onboarding is finished and saves every answer at once, in order.
export const useWeeklyReviewState = (openStore: () => Promise<WeeklyReviewStore>): WeeklyReviewContextValue => {
  const { status: onboardingStatus, completed, completedAt, answers, answersHealthEraseCount, healthConsent, services } = useOnboarding()
  const [status, setStatus] = useState<WeeklyReviewStatus>('loading')
  const loadToday = useCallback((store: WeeklyReviewStore) => store.load(checkInDayFor(services.now())), [services])
  const {
    answers: data,
    answersRef: dataRef,
    storeRef,
    localWrites,
    saveError,
    saveErrorNotice,
    commit,
    readStored,
    setStored,
    reload,
    eraseCountNow,
  } = useStoredAnswers<WeeklyReviewStore, WeeklyReviewSnapshot>({ initial: emptySnapshot, read: loadToday })
  const [attempt, setAttempt] = useState(0)
  // A change from another phone, or a health-app weight, heard during the first load and not read yet.
  const hasMissedChange = useRef(false)
  const reviewDays = useReviewDays()
  // Read when the answers load: a day changed later doesn't load them again.
  const reviewDayHistory = useRef(reviewDays.history)
  reviewDayHistory.current = reviewDays.history
  const isReadyToLoad = onboardingStatus === 'ready' && completed && reviewDays.status === 'ready'
  const hasConsent = canCalculateScore(healthConsent)
  const onboardingStrength = answers.baseline.strengthDays
  const onboardingFocusAction = answers.focusAction

  useEffect(() => {
    if (!isReadyToLoad) return undefined
    let isActive = true
    // MF-20: health erases heard during this load. The onboarding answers this load holds are from before an erase
    // (the erase clears them and the next load decides again), so after one this load writes nothing.
    let erases = 0
    let unsubscribeErase: (() => void) | undefined
    let unsubscribeChanges: (() => void) | undefined
    setStatus('loading')
    const load = async () => {
      try {
        const store = await openStore()
        if (!isActive) return
        unsubscribeErase = store.onHealthErased?.(() => {
          erases += 1
        })
        // From before the first read, as in useOnboarding: `useExternalReload` takes over once this is ready.
        unsubscribeChanges = store.onExternalChange?.(() => {
          hasMissedChange.current = true
        })
        const mayWrite = () => isActive && erases === 0
        // RF-101: an erase is heard only after it commits, and one that finished before the listener was added is not
        // heard at all. So each write also checks, in its own transaction, the erase count read just before the
        // onboarding answers it writes from, and is refused when an erase committed since. That count is older than
        // the store's (an erase between the two, during `openAppSync()` say, would leave the store's count current);
        // the store's is used only when onboarding does not read one (tests).
        const guard: HealthEraseGuard = { unlessHealthErasedSince: answersHealthEraseCount ?? store.healthEraseCount }
        // False when nothing was stored: after an erase, or without a valid health agreement (RF-250). The review loads all the
        // same, and "written" isn't marked, so the first load after a "yes" writes it.
        const write = async (save: () => Promise<void>): Promise<boolean> => {
          if (!mayWrite()) return false
          try {
            await save()
            return true
          } catch (error) {
            if (!isHealthErasedError(error) && healthSaveRefusalOf(error) === null) throw error
            return false
          }
        }
        const today = checkInDayFor(services.now())
        // Again after a change or an erase during the read, so what it removed is never shown. The writes below come before
        // a read, never during one, so they can't make it go round.
        // Only while this load is active: a newer one shares `hasMissedChange`.
        const read = async () => {
          let erasesRead: number
          let stored: WeeklyReviewSnapshot
          do {
            hasMissedChange.current = false
            erasesRead = erases
            stored = await store.load(today)
          } while (isActive && (hasMissedChange.current || erasesRead !== erases))
          return stored
        }
        let snapshot = await read()
        // H2: the onboarding strength answer counts as one answered week, stored once (health consent only).
        // The check-in day onboarding finished (04:00 boundary), as on Home and in useReviewToday (RF-53 follow-up).
        const onboardingDay = completedAt ? onboardingCheckInDay({ completedAt, now: services.now() }) : null
        if (mayWrite() && hasConsent && onboardingDay && !snapshot.state.onboardingStrengthWritten && onboardingStrength && onboardingStrength !== 'notSure') {
          const weekStart = onboardingStrengthWeekStart(onboardingDay, reviewDayHistory.current)
          const isAnswered = snapshot.weeks.some((week) => week.weekStart === weekStart && week.strengthDays !== null)
          const isKept =
            isAnswered ||
            (await write(() => store.saveWeeklyAnswers(weekStart, { strengthDays: strengthDaysForOnboardingAnswer(onboardingStrength) }, guard)))
          if (isKept) await write(() => store.saveState({ ...snapshot.state, onboardingStrengthWritten: true }, guard))
          if (!isActive) return
          snapshot = await read()
        }
        // RF-33: "Make it my focus" on screen 8 becomes a real focus row, once, the same way area detail saves one.
        const onboardingIdea = onboardingFocusAction ? focusIdeaById(onboardingFocusAction) : undefined
        if (mayWrite() && onboardingDay && onboardingIdea && !snapshot.state.onboardingFocusWritten) {
          let isKept = true
          if (isOnboardingFocusDue(snapshot.focus, today, onboardingDay)) {
            const { weekStart, countsFrom } = focusSlotFor(snapshot.focus, today, reviewDayHistory.current)
            isKept = await write(() => store.saveFocus({ weekStart, pillar: onboardingIdea.pillar, action: onboardingIdea.id, progressDays: 0, dismissedPillars: [], countsFrom }, guard))
          }
          if (isKept) await write(() => store.saveState({ ...snapshot.state, onboardingFocusWritten: true }, guard))
          if (!isActive) return
          snapshot = await read()
        }
        if (!isActive) return
        storeRef.current = store
        // The count from before the snapshot was read.
        setStored({ answers: snapshot, eraseCount: store.healthEraseCount })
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
      unsubscribeChanges?.()
    }
  }, [isReadyToLoad, openStore, services, attempt, setStored, storeRef, hasConsent, completedAt, onboardingStrength, onboardingFocusAction, answersHealthEraseCount])

  // Sync pulled weekly answers, periodic answers or focus from another phone: the review and Home's focus card
  // reload quietly, after any answer still being saved here.
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites, hasMissedChange, load: readStored, apply: setStored })

  const nowIso = useCallback(() => services.now().toISOString(), [services])

  const answeredFrom = useRef<readonly string[]>([])
  const takeAnsweredFrom = useCallback(() => {
    const days = answeredFrom.current
    answeredFrom.current = []
    return days
  }, [])

  // Dropped after a health erase: nothing asked for the agreement then, and the page would say "Try again".
  const withReasonWhenDropped = useCallback(
    async (save: Promise<boolean>): Promise<boolean> => {
      const isSaved = await save
      if (!isSaved) await storeRef.current?.requireAgreement()
      return isSaved
    },
    [storeRef],
  )

  // An answer that counts on past days is on the stored list of changes too. Read again with the answers, it goes from the list
  // once the past days are scored (RF-243).
  const thenReadChanges = useCallback(
    async (save: Promise<boolean>, countsFrom: string): Promise<boolean> => {
      const isSaved = await save
      if (isSaved && countsFrom < checkInDayFor(services.now())) void reload()
      return isSaved
    },
    [reload, services],
  )

  const answerWeek = useCallback(
    (weekStart: string, change: Partial<WeeklyAnswers>, typedAtEraseCount?: number) => {
      const now = nowIso()
      const isClearing = Object.values(change).every((value) => value === null)
      if (weekChangeFor(dataRef.current.weeks, weekStart, change)) answeredFrom.current = [...answeredFrom.current, weekCountsFrom(weekStart)]
      const commitWeek = commit({
        apply: (current) => {
          const saved = weekChangeFor(current.weeks, weekStart, change)
          return saved ? { ...current, weeks: mergeWeek(current.weeks, weekStart, saved, now) } : current
        },
        save: async (store, before, guard) => {
          const saved = weekChangeFor(before.weeks, weekStart, change)
          if (saved) await store.saveWeeklyAnswers(weekStart, saved, guard)
        },
        dropAfterErase: dropSince(typedAtEraseCount),
      })
      const save = thenReadChanges(commitWeek, weekCountsFrom(weekStart))
      return (isClearing ? save : withReasonWhenDropped(save)).then(() => true, falseUnlessRefused)
    },
    [commit, dataRef, nowIso, thenReadChanges, withReasonWhenDropped],
  )

  const savePeriodic = useCallback(
    (answer: PeriodicAnswer, typedAtEraseCount?: number) => {
      const now = nowIso()
      answeredFrom.current = [...answeredFrom.current, answer.answeredOn]
      const save = commit({
        apply: (current) => ({ ...current, periodic: mergePeriodic(current.periodic, answer, now) }),
        save: (store, _before, guard) => store.savePeriodic(answer, guard),
        dropAfterErase: dropSince(typedAtEraseCount),
      })
      return withReasonWhenDropped(thenReadChanges(save, answer.answeredOn)).catch(falseUnlessRefused)
    },
    [commit, nowIso, thenReadChanges, withReasonWhenDropped],
  )

  const deletePeriodic = useCallback(
    async (answer: PeriodicAnswerRecord) => {
      const isDeleted = await commit({
        apply: (current) => {
          const periodic = current.periodic.filter((record) => !isSameRecord(record, answer))
          return periodic.length === current.periodic.length ? current : { ...current, periodic }
        },
        save: (store) => store.deletePeriodic(answer),
      }).catch(() => false)
      if (isDeleted) await reload()
      return isDeleted
    },
    [commit, reload],
  )

  const answerItem = useCallback(
    (answer: ItemAnswer) => {
      const now = nowIso()
      answeredFrom.current = [...answeredFrom.current, answer.today]
      const save = commit({
        apply: (current) => {
          const { state, completed } = withItemAnswer(current.state, answer)
          return { ...current, state, periodic: completed ? mergePeriodic(current.periodic, completed, now) : current.periodic }
        },
        save: async (store, before, guard) => {
          const { state, completed } = withItemAnswer(before.state, answer)
          if (completed) await store.savePeriodic(completed, { ...guard, state })
          else await store.saveState(state, guard)
        },
      })
      return thenReadChanges(save, answer.today).catch(falseUnlessRefused)
    },
    [commit, nowIso, thenReadChanges],
  )

  const saveFocus = useCallback(
    async (focus: FocusInput) => {
      const now = nowIso()
      // The dismissed area was suggested from the score of that time: after a health erase only the picked focus is saved.
      const focusOnScreen = dataRef.current.focus
      const inputFor = (current: WeeklyReviewSnapshot) => (current.focus === focusOnScreen ? focus : { ...focus, dismissedPillars: [] })
      await commit({
        apply: (current) => ({ ...current, focus: mergeFocus(current.focus, inputFor(current), now) }),
        save: (store, before, guard) => store.saveFocus(inputFor(before), guard),
      })
    },
    [commit, dataRef, nowIso],
  )

  const saveWeek = useCallback(
    (weekStart: string, focus: FocusInput | null, openedAtEraseCount: number | undefined) => {
      const now = nowIso()
      const save = commit({
        apply: (current) => {
          const completedAt = current.weeks.find((week) => week.weekStart === weekStart)?.completedAt ?? now
          return {
            ...current,
            focus: focus ? mergeFocus(current.focus, focus, now) : current.focus,
            weeks: mergeWeek(current.weeks, weekStart, { completedAt }, now),
          }
        },
        save: (store, _before, guard) => store.markCompleted(weekStart, { ...guard, focus }),
        dropAfterErase: openedAtEraseCount === undefined ? true : { since: openedAtEraseCount },
      })
      return withReasonWhenDropped(save)
    },
    [commit, nowIso, withReasonWhenDropped],
  )

  const updateState = useCallback(
    (update: (state: ReviewLocalState) => ReviewLocalState, { isAppMade = false }: { isAppMade?: boolean } = {}) => {
      const { state } = dataRef.current
      if (update(state) === state) return
      void commit({
        apply: (current) => {
          const next = update(current.state)
          return next === current.state ? current : { ...current, state: next }
        },
        save: (store, before, guard) => store.saveState(update(before.state), guard),
        dropAfterErase: isAppMade,
        isBookkeeping: true,
      }).catch(() => undefined)
    },
    [commit, dataRef],
  )

  // Profile data, which a health erase keeps: saved also after one.
  const setTypicalDay = useCallback(
    (typicalDay: TypicalDay) =>
      commit({
        apply: (current) => ({ ...current, typicalDay }),
        save: (store) => store.setTypicalDay(typicalDay),
      }).catch(falseUnlessRefused),
    [commit],
  )

  // The weeks end on the review days, so without those the answers can't be used either.
  const shownStatus = reviewDays.status === 'ready' ? status : reviewDays.status
  const { retry: retryReviewDays } = reviewDays
  const retry = useCallback(() => {
    retryReviewDays()
    setAttempt((value) => value + 1)
  }, [retryReviewDays])

  return useMemo(
    () => ({ status: shownStatus, data, saveError, saveErrorNotice, answerWeek, savePeriodic, deletePeriodic, takeAnsweredFrom, reload, answerItem, saveFocus, eraseCountNow, saveWeek, updateState, setTypicalDay, retry }),
    [shownStatus, data, saveError, saveErrorNotice, answerWeek, savePeriodic, deletePeriodic, takeAnsweredFrom, reload, answerItem, saveFocus, eraseCountNow, saveWeek, updateState, setTypicalDay, retry],
  )
}
