import { checkInDayFor } from '@tothe100/core-scoring'
import { healthSaveRefusalOf, type TobaccoRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import type { TobaccoAnswers } from '../onboardingAnswers'
import { canCalculateScore } from '../onboardingFlow'
import {
  activeQuitDateFor,
  anniversaryDayKeys,
  canStartQuitPlan,
  endedQuitPlanRow,
  freeDaysCount,
  quitDateToSave,
  quitPhaseFor,
  quitProductFor,
  scoringQuitPlanFor,
  tobaccoRowFromOnboarding,
  withPlanKept,
  withQuitDate,
  type QuitPhase,
  type QuitProduct,
  type ScoringQuitPlan,
} from '../quitPlan'
import type { QuitPlanStore } from '../quitPlanStore'
import { logStorageFailure } from '../storageFailureLog'
import { tobaccoEditFor, type TobaccoEdit, type TobaccoEditResult } from '../tobaccoEdit'
import { useOnboarding } from './useOnboarding'

export type QuitPlanStatus = 'loading' | 'error' | 'ready'

// The toast after a quit-plan change (quit-plan 3.3, 6.1, 6.2). Never one for the anniversary end (decision 61).
export type QuitPlanToast = 'set' | 'changed' | 'stopped' | 'kept'

// `planEnded`: the plan reached its first anniversary while the screen was open (6.3), or another phone stopped it: nothing
// else was saved, and the screen closes to area detail with no toast. `unchanged`: also when another phone moved the quit
// date before "Keep my quit date"; the screen stays open with the new date.
export type QuitPlanWriteResult = 'saved' | 'unchanged' | 'planEnded'

// Ahead and day 1: `stop`. Day 2 and on: the question's two answers (6.2).
export type QuitPlanStopAnswer = 'stop' | 'keepQuitDate' | 'removeQuitDate'

export type QuitPlanContextValue = {
  // `error` after a failed read. A failed read again (a sync pull, a later check-in day, a retry) keeps the last good
  // read's row and plan, so `isRead` stays true; a failed first read leaves nothing to score from.
  status: QuitPlanStatus
  // `row`, `activeQuitDate` and `scoringPlan` come from a good read; nothing is scored until there is one (architecture
  // 6.3 section 3). False before the first read lands, and after a failed read for a changed tobacco answer or health
  // consent (an erase): the last good read was for another one. While a read is in flight the last good one stays.
  isRead: boolean
  // The live tobacco row (architecture 6.3), or null before the tobacco question is answered.
  row: TobaccoRecord | null
  // The check-in day the plan was last read on. The screens use this one, so nothing moves while they are open.
  today: string
  product: QuitProduct | null
  // Only while a plan is active.
  activeQuitDate: string | null
  phase: QuitPhase | null
  scoringPlan: ScoringQuitPlan | null
  canStart: boolean
  // Both reject when the write fails (the screen says so and keeps the choice).
  // RF-250: when the health agreement doesn't count, `setQuitDate`, "keepQuitDate", `saveFirstAnswer` and `editAnswer` reject
  // with an error of which `healthSaveRefusalOf` gives the reason. Nothing is stored, and the plan and `status` stay as they
  // were. "stop" and "removeQuitDate" are never refused.
  setQuitDate: (quitDate: string) => Promise<QuitPlanWriteResult>
  stop: (answer: QuitPlanStopAnswer) => Promise<QuitPlanWriteResult>
  // The tobacco question answered after setup (Areas to add), stored like in setup: the onboarding answer and its copy in
  // the row, with today's date, both or neither (RF-213). Rejects when the agreement refused it. False when it could not be stored, or when there is an answer already:
  // another phone's answer, or its quit plan, is never replaced.
  saveFirstAnswer: (tobacco: TobaccoAnswers) => Promise<boolean>
  // The tobacco answer changed in Profile (profile 7.2, 7.3): what `tobaccoEditFor` says, on the row as it is at the write,
  // and the number a day on this phone. False when nothing was saved: a failed write, or another phone's plan or answer
  // came between, which `row` then holds. Rejects when the agreement refused it.
  editAnswer: (edit: TobaccoEdit) => Promise<boolean>
  // Section 5.1 D: "Yes" answers on card E from the quit date to today.
  loadFreeDays: () => Promise<number>
  toast: QuitPlanToast | null
  dismissToast: () => void
  retry: () => void
}

export const QuitPlanContext = createContext<QuitPlanContextValue | null>(null)

export const useQuitPlan = (): QuitPlanContextValue => {
  const value = useContext(QuitPlanContext)
  if (!value) throw new Error('useQuitPlan must be used inside QuitPlanProvider')
  return value
}

// Null outside QuitPlanProvider: the check-in and Home then behave as before the plan existed (tests, stories).
export const useOptionalQuitPlan = (): QuitPlanContextValue | null => useContext(QuitPlanContext)

type Snapshot = { row: TobaccoRecord | null; today: string }

// A save the app makes by itself: when the health agreement refuses it, it waits for a "yes".
const saveOrWait = async (save: Promise<unknown>): Promise<void> => {
  try {
    await save
  } catch (error) {
    if (healthSaveRefusalOf(error) === null) throw error
  }
}

// Reads the tobacco row once onboarding is finished: copies the onboarding answer into it the first time
// (architecture 6.3 section 1), then works out the anniversary end on read, before anything is scored (6.3, decision
// 61). The end writes the row in the same step and shows nothing.
export const useQuitPlanState = (openStore: () => Promise<QuitPlanStore>): QuitPlanContextValue => {
  const { status: onboardingStatus, completed, completedAt, answers, healthConsent, saveAnswer, services } = useOnboarding()
  const [status, setStatus] = useState<QuitPlanStatus>('loading')
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({ row: null, today: checkInDayFor(services.now()) }))
  const [toast, setToast] = useState<QuitPlanToast | null>(null)
  const [attempt, setAttempt] = useState(0)
  // The tobacco answer and consent of the last good read.
  const [readFor, setReadFor] = useState<string | null>(null)
  const storeRef = useRef<QuitPlanStore | null>(null)
  const isReadyToLoad = onboardingStatus === 'ready' && completed
  // The answer the one-time copy reads. A change (onboarding finishing, a health erase clearing it) reads again.
  const tobaccoKey = JSON.stringify(answers.tobacco)
  const readKey = `${tobaccoKey}|${healthConsent}`
  const tobaccoRef = useRef(answers.tobacco)
  tobaccoRef.current = answers.tobacco
  const healthConsentRef = useRef(healthConsent)
  healthConsentRef.current = healthConsent

  const read = useCallback(
    async (store: QuitPlanStore): Promise<Snapshot> => {
      const today = checkInDayFor(services.now())
      let row = await store.load()
      // The one-time copy needs the health-data consent (the row is health data and syncs under it); without it the
      // score keeps the onboarding answer. The copy is never sent before a pull has shown the server has no row.
      if (!row && canCalculateScore(healthConsentRef.current)) {
        const answeredOn = completedAt ? checkInDayFor(new Date(completedAt)) : today
        const copy = tobaccoRowFromOnboarding(tobaccoRef.current, answeredOn)
        if (copy) {
          await saveOrWait(store.saveOnboardingCopy(copy))
          row = await store.load()
        }
      }
      if (row?.status === 'quitting' && row.quitDate) {
        const keys = anniversaryDayKeys(row.quitDate, today)
        const first = keys[0]
        if (first) {
          const { quitDate } = row
          const checkIns = await store.loadCheckIns(first, today)
          if (endedQuitPlanRow(row, today, checkIns)) {
            // Only the plan that was read: another phone may have stopped or moved it meanwhile (RF-326).
            // Refused: the plan goes on, and ends at the first read after a "yes".
            await saveOrWait(store.edit((now) => (activeQuitDateFor(now) === quitDate ? endedQuitPlanRow(now, today, checkIns) : null)))
            row = await store.load()
          }
        }
      }
      return { row, today }
    },
    [completedAt, services],
  )

  useEffect(() => {
    if (!isReadyToLoad) return undefined
    let isActive = true
    let unsubscribe: (() => void) | undefined
    const load = async () => {
      try {
        const store = await openStore()
        if (!isActive) return
        // Heard once the store is open, whether this read succeeds or not: after a failed read a later sync pull reads
        // again (RF-123).
        unsubscribe = store.onExternalChange?.(() => setAttempt((value) => value + 1))
        const next = await read(store)
        if (!isActive) return
        storeRef.current = store
        setSnapshot(next)
        setReadFor(readKey)
        setStatus('ready')
      } catch (error) {
        logStorageFailure('quitPlan', error)
        // The snapshot is left as it was: a failed read again keeps scoring from the last good one (`isRead`).
        if (isActive) setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [isReadyToLoad, openStore, read, attempt, readKey])

  // Back in the foreground on a later check-in day than the last read: read again, so a plan that reached its first
  // anniversary while the app was in the background ends before anything is scored (6.3, decision 61). Once per
  // check-in day: the read moves `today`, so later returns on the same day read nothing. After a failed read, every
  // return reads again, whatever the day: the score writer waits for a good read (RF-123; Hirao, #490).
  const lastReadDay = useRef(snapshot.today)
  lastReadDay.current = snapshot.today
  useEffect(() => {
    if (status === 'loading') return undefined
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return
      const day = checkInDayFor(services.now())
      if (status !== 'error' && day === lastReadDay.current) return
      lastReadDay.current = day
      setAttempt((value) => value + 1)
    })
    return () => subscription.remove()
  }, [status, services])

  // Before any change: read again, so a plan that reached its anniversary since the screen opened ends first and
  // nothing else is saved (6.3, "Plan screen open across 04:00").
  // `needsAgreement`: asked before the page hears of the read, so a refusal finds it open and can be shown there, also when
  // another phone deleted the answer or stopped the plan. The save asks again.
  const freshStore = useCallback(async ({ needsAgreement = false } = {}): Promise<{ store: QuitPlanStore; current: Snapshot; ended: boolean }> => {
    const store = storeRef.current
    if (!store) throw new Error('Quit plan store is not open')
    const wasActive = activeQuitDateFor(snapshot.row) !== null
    const current = await read(store)
    if (needsAgreement) await store.requireAgreement()
    setSnapshot(current)
    return { store, current, ended: wasActive && activeQuitDateFor(current.row) === null }
  }, [read, snapshot.row])

  const setQuitDate = useCallback(
    async (quitDate: string): Promise<QuitPlanWriteResult> => {
      const { store, current, ended } = await freshStore({ needsAgreement: true })
      if (ended) return 'planEnded'
      const { row, today } = current
      if (!row) throw new Error('No tobacco answer to start a plan from')
      const activeDate = activeQuitDateFor(row)
      const saved = quitDateToSave(quitDate, today)
      if (activeDate === saved) return 'unchanged'
      if (activeDate === null && !canStartQuitPlan(row, true)) throw new Error('A quit plan cannot start here')
      // On the row as it is now. A plan to move that another phone just stopped isn't started again (RF-326).
      const isSaved = await store.edit((now) =>
        activeQuitDateFor(now) !== null || (activeDate === null && canStartQuitPlan(now, true)) ? withQuitDate(now, saved) : null,
      )
      setSnapshot({ row: await store.load(), today })
      if (!isSaved) return 'planEnded'
      setToast(activeDate === null ? 'set' : 'changed')
      return 'saved'
    },
    [freshStore],
  )

  const shownQuitDate = activeQuitDateFor(snapshot.row)
  const stop = useCallback(
    async (answer: QuitPlanStopAnswer): Promise<QuitPlanWriteResult> => {
      const { store, current, ended } = await freshStore({ needsAgreement: answer === 'keepQuitDate' })
      if (ended) return 'planEnded'
      const { row, today } = current
      if (!row || activeQuitDateFor(row) === null) return 'unchanged'
      // "Keep my quit date" is about the date on the screen: a plan moved or stopped on another phone stays as it is (RF-326).
      const isSaved =
        answer === 'keepQuitDate'
          ? await store.edit((now) => (activeQuitDateFor(now) === shownQuitDate ? withPlanKept(now, today) : null))
          : await store.stopPlan()
      const next = await store.load()
      setSnapshot({ row: next, today })
      if (!isSaved) return activeQuitDateFor(next) === null ? 'planEnded' : 'unchanged'
      setToast(answer === 'keepQuitDate' ? 'kept' : 'stopped')
      return 'saved'
    },
    [freshStore, shownQuitDate],
  )

  const saveFirstAnswer = useCallback(
    async (tobacco: TobaccoAnswers): Promise<boolean> => {
      try {
        const { store, current } = await freshStore({ needsAgreement: true })
        if (current.row) return false
        const copy = tobaccoRowFromOnboarding(tobacco, current.today)
        if (!copy) return false
        const isSaved = await store.saveOnboardingCopy(copy, tobacco)
        // A failed read changes nothing about the save: the changed answer is read again below.
        await store.load().then(
          (row) => setSnapshot({ row, today: current.today }),
          (error: unknown) => logStorageFailure('quitPlan', error),
        )
        // Stored already: this brings the copy in memory along. When it fails or is refused, the stored answers are read again.
        if (isSaved) await saveAnswer((answers) => ({ ...answers, tobacco })).catch(() => false)
        return isSaved
      } catch (error) {
        if (healthSaveRefusalOf(error) !== null) throw error
        logStorageFailure('quitPlan', error)
        return false
      }
    },
    [freshStore, saveAnswer],
  )

  const editAnswer = useCallback(
    async (edit: TobaccoEdit): Promise<boolean> => {
      try {
        const { store, current } = await freshStore()
        // No row any more (a health erase): nothing is written.
        let result: TobaccoEditResult = { outcome: 'changedElsewhere' }
        const { answers: tobacco, shown } = edit
        const isPhoneAnswerChanged = JSON.stringify(tobacco) !== JSON.stringify(shown)
        // The row and this phone's own copy, which alone has the number a day: both or neither.
        await store.edit(
          (row) => {
            result = tobaccoEditFor(edit, row, current.today)
            return result.outcome === 'write' ? result.row : null
          },
          () => (isPhoneAnswerChanged && result.outcome !== 'changedElsewhere' ? tobacco : null),
        )
        setSnapshot({ row: await store.load(), today: current.today })
        if ((result as TobaccoEditResult).outcome === 'changedElsewhere') return false
        // Stored already: this brings the copy in memory along. When it fails or is refused, the stored answers are read again.
        if (isPhoneAnswerChanged) await saveAnswer((answers) => ({ ...answers, tobacco })).catch(() => false)
        return true
      } catch (error) {
        if (healthSaveRefusalOf(error) !== null) throw error
        logStorageFailure('quitPlan', error)
        return false
      }
    },
    [freshStore, saveAnswer],
  )

  const loadFreeDays = useCallback(async () => {
    const store = storeRef.current
    const quitDate = activeQuitDateFor(snapshot.row)
    if (!store || !quitDate || quitDate > snapshot.today) return 0
    return freeDaysCount(await store.loadCheckIns(quitDate, snapshot.today), quitDate, snapshot.today)
  }, [snapshot])

  const dismissToast = useCallback(() => setToast(null), [])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  const { today } = snapshot
  const isRead = readFor !== null && (status !== 'error' || readFor === readKey)
  const row = isRead ? snapshot.row : null
  const activeQuitDate = isRead ? activeQuitDateFor(row) : null
  const product = row ? quitProductFor(row) : null
  const phase = useMemo(() => (activeQuitDate ? quitPhaseFor(activeQuitDate, today) : null), [activeQuitDate, today])
  const scoringPlan = useMemo(() => (isRead ? scoringQuitPlanFor(row) : null), [isRead, row])
  const canStart = status === 'ready' && canStartQuitPlan(row, canCalculateScore(healthConsent))

  return useMemo(
    () => ({
      status,
      isRead,
      row,
      today,
      product,
      activeQuitDate,
      phase,
      scoringPlan,
      canStart,
      setQuitDate,
      stop,
      saveFirstAnswer,
      editAnswer,
      loadFreeDays,
      toast,
      dismissToast,
      retry,
    }),
    [status, isRead, row, today, product, activeQuitDate, phase, scoringPlan, canStart, setQuitDate, stop, saveFirstAnswer, editAnswer, loadFreeDays, toast, dismissToast, retry],
  )
}
