import type { FoodDayRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, type DayAnswers } from '../checkInAnswers'
import { alcoholCaution } from '../consts'
import type { MealLogStore } from '../mealLogStore'
import { drinkDayOf, type DrinkDay, type LoggedAlcohol } from '../focusDays'
import type { DrinkDaysAnswer } from '../sync'
import { canCalculateScore } from '../onboardingFlow'
import { checkInPatchFor, confirmedLogOf, fillsDrinksAnswer, hasSomethingToSave, type SnapItem, type SnapSource } from '../snapItems'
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
  // Whether this phone can know the last days' drinks (RF-267). null: the logs are loading or can't be read.
  drinkDays: DrinkDaysAnswer | null
  // The same, and the days themselves, as stored now: a pull can be saved before the screen has read it again.
  readDrinkDaysNow: () => Promise<{ answer: DrinkDaysAnswer; drinkDayFor: (day: string) => DrinkDay }>
  // "Looks right": stores the AI result in `food_days` and writes the day's check-in answers (food groups, and
  // drinks only now that the user confirmed). False when nothing was written, because the items hold nothing to store.
  // Rejects when the write fails, so the screen can stay open and say so, and with the reason (`healthSaveRefusalOf`) when a
  // log has alcohol above 0 g and the health agreement doesn't count: then nothing of it is stored (RF-250).
  confirm: (day: string, items: readonly SnapItem[], source: SnapSource, language: string) => Promise<boolean>
  retry: () => void
}

export const MealLogContext = createContext<MealLogContextValue | null>(null)

// Null outside MealLogProvider, so the check-in cards still work in tests that don't add it.
export const useMealLogs = (): MealLogContextValue | null => useContext(MealLogContext)

type LoadedLogs = {
  // The check-in day the logs were read for.
  today: string
  records: FoodDayRecord[]
  drinkDays: DrinkDaysAnswer
}

// The alcohol rule looks at 7 days that end today or yesterday.
const firstLoadedDay = (today: string) => addDays(today, -alcoholCaution.windowDays)

// What can't be read isn't known.
const readDrinkDays = async (store: MealLogStore): Promise<DrinkDaysAnswer> => {
  try {
    return (await store.readDrinkDays?.()) ?? 'onePhone'
  } catch {
    return 'notYet'
  }
}

const readLogs = async (store: MealLogStore, today: string): Promise<LoadedLogs> => {
  // Before the days: a sync that finishes in between is read again.
  const drinkDays = await readDrinkDays(store)
  return { today, records: await store.loadDays(firstLoadedDay(today), today), drinkDays }
}

const loggedAlcoholIn = ({ today, records }: LoadedLogs, day: string): LoggedAlcohol => {
  const record = records.find((candidate) => candidate.day === day)
  if (record && record.alcoholGrams > 0) return true
  if (record?.loggedOnOtherPhone) return 'otherPhone'
  return day >= firstLoadedDay(today) && day <= today ? false : null
}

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
    (day: string): LoggedAlcohol => (status === 'ready' && logs ? loggedAlcoholIn(logs, day) : null),
    [logs, status],
  )
  const drinkDays = status === 'ready' && logs ? logs.drinkDays : null

  const readDrinkDaysNow = useCallback(async () => {
    const store = storeRef.current
    if (!store) throw new Error('Meal log store is not open')
    const stored = await readLogs(store, checkInDay)
    const checkIns = await store.loadCheckIns?.(firstLoadedDay(checkInDay), checkInDay)
    const drinksOn = (day: string) => checkIns?.find((record) => record.day === day)?.drinks ?? null
    return { answer: stored.drinkDays, drinkDayFor: (day: string) => drinkDayOf(drinksOn(day), loggedAlcoholIn(stored, day)) }
  }, [checkInDay])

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
      if (!hasSomethingToSave(log)) return false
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
      const writesDrinks = isHealthOn && fillsDrinksAnswer(alcoholAnswer, log.alcoholGrams)
      const foodAnswer = answer(day, (answers) => checkInPatchFor(answers, { log, previousGrams, writesDrinks: false }), { dropIfErasedSince })
      // On its own: when the health agreement stops after the log was saved, the food still fills in its question, and this
      // is left out without a message (RF-250). Only after the food was saved: saving this would take away the food's notice.
      if (writesDrinks) {
        const drinksPatchFor = (answers: DayAnswers) => {
          const { drinks } = checkInPatchFor(answers, { log, previousGrams, writesDrinks })
          return drinks === undefined ? {} : { drinks }
        }
        void foodAnswer.then((isSaved) => isSaved && answer(day, drinksPatchFor, { dropIfErasedSince, isFromLog: true })).catch(() => false)
      }
      return true
    },
    [alcoholAnswer, answer, isHealthOn, setAll],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(() => ({ status, forDay, hasLoggedAlcohol, drinkDays, readDrinkDaysNow, confirm, retry }), [status, forDay, hasLoggedAlcohol, drinkDays, readDrinkDaysNow, confirm, retry])
}
