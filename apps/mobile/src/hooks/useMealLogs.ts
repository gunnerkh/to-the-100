import type { FoodDayRecord } from '@tothe100/platform-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, emptyAnswers } from '../checkInAnswers'
import type { MealLogStore } from '../mealLogStore'
import { canCalculateScore } from '../onboardingFlow'
import { checkInPatchFor, confirmedLogOf, type SnapItem, type SnapSource } from '../snapItems'
import { snapLanguageOf } from '../snapDrinks'
import { useCheckIn } from './useCheckIn'
import { useExternalReload } from './useExternalReload'
import { useOnboarding } from './useOnboarding'
import { logStorageFailure } from '../storageFailureLog'

export type MealLogStatus = 'loading' | 'error' | 'ready'

export type MealLogContextValue = {
  status: MealLogStatus
  // The day's confirmed AI results, or null.
  forDay: (day: string) => FoodDayRecord | null
  // "Looks right": stores the AI result in `food_days` and writes the day's check-in answers (food groups, and
  // drinks only now that the user confirmed). Rejects when the write fails, so the screen can stay open and say so.
  confirm: (day: string, items: readonly SnapItem[], source: SnapSource, language: string) => Promise<void>
  retry: () => void
}

export const MealLogContext = createContext<MealLogContextValue | null>(null)

// Null outside MealLogProvider, so the check-in cards still work in tests that don't add it.
export const useMealLogs = (): MealLogContextValue | null => useContext(MealLogContext)

// Loads today's and yesterday's confirmed logs (the check-in cards ask about one of the two).
export const useMealLogState = (openStore: () => Promise<MealLogStore>): MealLogContextValue => {
  const checkIn = useCheckIn()
  const { answers, healthConsent } = useOnboarding()
  const [status, setStatus] = useState<MealLogStatus>('loading')
  const [records, setRecords] = useState<FoodDayRecord[]>([])
  const [attempt, setAttempt] = useState(0)
  const storeRef = useRef<MealLogStore | null>(null)
  const recordsRef = useRef<FoodDayRecord[]>([])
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
        const loaded = await store.loadDays(addDays(checkInDay, -1), checkInDay)
        if (!isActive) return
        storeRef.current = store
        recordsRef.current = loaded
        setRecords(loaded)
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

  const setAll = useCallback((next: FoodDayRecord[]) => {
    recordsRef.current = next
    setRecords(next)
  }, [])

  // Sync pulled food days from another phone: reload today's and yesterday's logs, so the Food and Drinks cards'
  // "From your logs" lines are current without a restart.
  const loadRecent = useCallback((store: MealLogStore) => store.loadDays(addDays(checkInDay, -1), checkInDay), [checkInDay])
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites, load: loadRecent, apply: setAll })

  const forDay = useCallback((day: string) => records.find((record) => record.day === day) ?? null, [records])

  // The Alcohol card exists only for drinkers with score consent; nobody else gets a drinks answer from a log.
  const writesDrinks = answers.alcohol === 'yes' && canCalculateScore(healthConsent)
  const { answer, answersFor } = checkIn

  const confirm = useCallback(
    async (day: string, items: readonly SnapItem[], source: SnapSource, language: string) => {
      const store = storeRef.current
      if (!store) throw new Error('Meal log store is not open')
      const log = confirmedLogOf(items, source, snapLanguageOf(language))
      const before = recordsRef.current.find((record) => record.day === day) ?? null
      const hasFoodOrDrink = log.goodGroups.length > 0 || log.limitGroups.length > 0 || log.hasAlcohol
      if (hasFoodOrDrink) {
        const write = store.addLog(day, {
          goodGroups: log.goodGroups,
          limitGroups: log.limitGroups,
          alcoholGrams: log.alcoholGrams,
          source: log.source,
        })
        localWrites.current = write
        const saved = await write
        setAll([...recordsRef.current.filter((record) => record.day !== day), saved])
      }
      // TODO(Sulaman, Hirao): confirmed activity and "time with people" items have no local table yet
      // (`activities`, social moments); they are shown and confirmed but not stored.
      const patch = checkInPatchFor(answersFor(day) ?? emptyAnswers, {
        log,
        previousGrams: before?.alcoholGrams ?? 0,
        writesDrinks,
      })
      if (Object.keys(patch).length > 0) answer(day, patch)
    },
    [answer, answersFor, writesDrinks, setAll],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(() => ({ status, forDay, confirm, retry }), [status, forDay, confirm, retry])
}
