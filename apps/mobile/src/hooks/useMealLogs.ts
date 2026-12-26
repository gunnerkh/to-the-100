import type { FoodDayRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { addDays } from '../checkInAnswers'
import { alcoholCaution } from '../consts'
import type { MealLogStore } from '../mealLogStore'
import type { LoggedAlcohol } from '../focusDays'
import { canCalculateScore } from '../onboardingFlow'
import { checkInPatchFor, confirmedLogOf, fillsDrinksAnswer, type SnapItem, type SnapSource } from '../snapItems'
import { snapLanguageOf } from '../snapDrinks'
import { useCheckIn } from './useCheckIn'
import { useExternalReload } from './useExternalReload'
import { useOnboarding } from './useOnboarding'
import { logStorageFailure } from '../storageFailureLog'

export type MealLogStatus = 'loading' | 'error' | 'ready'

export type MealLogContextValue = {
  status: MealLogStatus
  // The confirmed AI results of today or yesterday, or null. Older days stay null although they are loaded: the weekly
  // review reads this too, and what it counts and says must not change with the alcohol rule (RF-147).
  forDay: (day: string) => FoodDayRecord | null
  // Whether alcohol above 0 g was logged that day, for the alcohol safety rule (RF-147): today and the 7 days before.
  // 'otherPhone': none here, but another phone logged food or drink, and its grams never get here (RF-157). null: not
  // known, because the logs are loading, can't be read, or don't reach that day.
  hasLoggedAlcohol: (day: string) => LoggedAlcohol
  // "Looks right": stores the AI result in `food_days` and writes the day's check-in answers (food groups, and
  // drinks only now that the user confirmed). Rejects when the write fails, so the screen can stay open and say so.
  confirm: (day: string, items: readonly SnapItem[], source: SnapSource, language: string) => Promise<void>
  retry: () => void
}

export const MealLogContext = createContext<MealLogContextValue | null>(null)

// Null outside MealLogProvider, so the check-in cards still work in tests that don't add it.
export const useMealLogs = (): MealLogContextValue | null => useContext(MealLogContext)

type LoadedLogs = {
  // The check-in day the logs were read for.
  today: string
  records: FoodDayRecord[]
}

// The alcohol rule looks at 7 days that end today or yesterday.
const firstLoadedDay = (today: string) => addDays(today, -alcoholCaution.windowDays)

const readLogs = async (store: MealLogStore, today: string): Promise<LoadedLogs> => ({
  today,
  records: await store.loadDays(firstLoadedDay(today), today),
})

// Loads the confirmed logs of today and the 7 days before.
export const useMealLogState = (openStore: () => Promise<MealLogStore>): MealLogContextValue => {
  const checkIn = useCheckIn()
  const { answers, healthConsent } = useOnboarding()
  const [status, setStatus] = useState<MealLogStatus>('loading')
  const [logs, setLogs] = useState<LoadedLogs | null>(null)
  const [attempt, setAttempt] = useState(0)
  const storeRef = useRef<MealLogStore | null>(null)
  const logsRef = useRef<LoadedLogs | null>(null)
  // The last confirmed log still being saved here; a reload after a pull waits for it.
  const localWrites = useRef<Promise<unknown>>(Promise.resolve())
  const checkInDay = checkIn.checkInDay
  const isCheckInReady = checkIn.status === 'ready'

  useEffect(() => {
    if (!isCheckInReady) return undefined
    let isActive = true
    const load = async () => {
      try {
        const store = await openStore()
        const loaded = await readLogs(store, checkInDay)
        if (!isActive) return
        storeRef.current = store
        logsRef.current = loaded
        setLogs(loaded)
        setStatus('ready')
      } catch (error) {
        // Logged in development builds only, without key material; release builds show the error state alone.
        logStorageFailure('mealLog', error)
        if (isActive) setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
    }
  }, [checkInDay, isCheckInReady, openStore, attempt])

  const setAll = useCallback((next: LoadedLogs) => {
    logsRef.current = next
    setLogs(next)
  }, [])

  // Sync pulled food days from another phone: reload the logs, so the Food and Drinks cards' "From your logs" lines and
  // the alcohol rule are current without a restart.
  const loadRecent = useCallback((store: MealLogStore) => readLogs(store, checkInDay), [checkInDay])
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites, load: loadRecent, apply: setAll })

  const forDay = useCallback(
    (day: string) => (logs && day >= addDays(logs.today, -1) ? (logs.records.find((record) => record.day === day) ?? null) : null),
    [logs],
  )

  const hasLoggedAlcohol = useCallback(
    (day: string): LoggedAlcohol => {
      if (status !== 'ready' || !logs) return null
      const record = logs.records.find((candidate) => candidate.day === day)
      if (record && record.alcoholGrams > 0) return true
      if (record?.loggedOnOtherPhone) return 'otherPhone'
      return day >= firstLoadedDay(logs.today) && day <= logs.today ? false : null
    },
    [logs, status],
  )

  // The check-in's drinks card depends on the logs after "No or rarely" (RF-211).
  const { answer, setLoggedAlcohol } = checkIn
  useEffect(() => setLoggedAlcohol(hasLoggedAlcohol), [hasLoggedAlcohol, setLoggedAlcohol])

  const isHealthOn = canCalculateScore(healthConsent)
  const alcoholAnswer = answers.alcohol

  const confirm = useCallback(
    async (day: string, items: readonly SnapItem[], source: SnapSource, language: string) => {
      const store = storeRef.current
      const loaded = logsRef.current
      if (!store || !loaded) throw new Error('Meal log store is not open')
      const log = confirmedLogOf(items, source, snapLanguageOf(language))
      const hasFoodOrDrink = log.goodGroups.length > 0 || log.limitGroups.length > 0 || log.hasAlcohol
      // TODO(Sulaman, Hirao): confirmed activity and "time with people" items have no local table yet
      // (`activities`, social moments); they are shown and confirmed but not stored.
      if (hasFoodOrDrink) {
        // A delete between this meal and its check-in answers removes the meal, so the answers are left out too (RF-165).
        const dropIfErasedSince = await store.readHealthEraseCount?.()
        const write = store.addLog(day, {
          goodGroups: log.goodGroups,
          limitGroups: log.limitGroups,
          alcoholGrams: log.alcoholGrams,
          source: log.source,
        })
        localWrites.current = write
        const saved = await write
        // Read again: a reload may have come in during the write.
        const current = logsRef.current ?? loaded
        setAll({ ...current, records: [...current.records.filter((record) => record.day !== day), saved] })
        // From the stored day, not from memory: after a delete the earlier meals are gone.
        const previousGrams = Math.max(0, saved.alcoholGrams - log.alcoholGrams)
        const writesDrinks = isHealthOn && fillsDrinksAnswer(alcoholAnswer, saved.alcoholGrams)
        answer(day, (answers) => checkInPatchFor(answers, { log, previousGrams, writesDrinks }), { dropIfErasedSince })
      }
    },
    [alcoholAnswer, answer, isHealthOn, setAll],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(() => ({ status, forDay, hasLoggedAlcohol, confirm, retry }), [status, forDay, hasLoggedAlcohol, confirm, retry])
}
