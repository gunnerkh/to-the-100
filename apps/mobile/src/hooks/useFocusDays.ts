import { automaticFocusDays, focusDayView, focusDaysToUndo, markFocusDay, type FocusClock, type FocusDay, type FocusDayView, type FocusWeek } from '@tothe100/core-scoring'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { focusRowsOn, recentFocusWeekStarts } from '../carriedFocus'
import { focusClockFor, focusTodayFor, focusWeekFor, stepMeasuresFor, type FocusToday } from '../focusDays'
import type { FocusDaysStore } from '../focusDaysStore'
import { canCalculateScore } from '../onboardingFlow'
import { logStorageFailure } from '../storageFailureLog'
import { useCheckIn } from './useCheckIn'
import { useCarry, type Carry } from './useCarry'
import { useOnboarding } from './useOnboarding'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type FocusDaysStatus = 'loading' | 'error' | 'ready'

// After "Change focus" saved (focus-detail 7): focus detail shows "This week's focus: {action}" or, in S7, "Next week's
// focus: {action}". `action` is the library id.
export type FocusSavedToast = { action: string; next: boolean }

export type FocusDaysContextValue = {
  status: FocusDaysStatus
  // The time of the last refresh: every button and window comes from it, so nothing changes under a finger (5.3)
  // except when a new check-in day starts.
  clock: FocusClock
  focus: FocusToday
  // The focus week that counts today: this week's focus, also on review day after "Save my week" (S7, Q-H5).
  week: FocusWeek | null
  days: readonly FocusDay[]
  // `days` are of this `week`, or couldn't be read. False for a moment when the week changes. The weekly review waits for it:
  // it takes the count once, when it opens.
  areDaysRead: boolean
  // Counted days of the latest focus rows (`recentFocusRowsLoaded`), with this week's live rows: which one-off ideas are
  // held back for 4 focus weeks (weekly review 8.1, `heldBackOneOffsFor`). Empty until loaded or when the read fails.
  recentDays: readonly FocusDay[]
  // `recentDays` has been read (or the read failed) for the focus rows as they are now. Until then a picker shows
  // "Loading…", so a held-back one-off never flashes up or gets ticked and then dropped (Hirao, RF-112 note 9).
  recentLoaded: boolean
  // Whether the focus may start again after a skipped review (RF-295). For `useFocusRows`; `status` is 'loading' while it is pending.
  carry: Carry
  view: FocusDayView | null
  // The counted days of one focus week, however old: for an opened past week. Rejects when they can't be read.
  readFocusDays: (weekStart: string) => Promise<readonly FocusDay[]>
  // Both reject when the write fails; the screen keeps the button and says so (S13). `mark` resolves false, with nothing
  // stored, when a health erase came after the focus on screen was read: that focus is gone (RF-165). `mark` also rejects
  // when the health agreement doesn't count (`healthSaveRefusalOf`), before both results; `undo` is never refused (RF-250).
  mark: (day: string) => Promise<boolean>
  undo: (day: string) => Promise<void>
  // Works the state out again with the time now (the screen appearing, the app returning to the foreground, a new check-in day).
  refresh: () => void
  retry: () => void
  toast: FocusSavedToast | null
  showToast: (toast: FocusSavedToast) => void
  dismissToast: () => void
}

export const FocusDaysContext = createContext<FocusDaysContextValue | null>(null)

export const useFocusDays = (): FocusDaysContextValue => {
  const value = useContext(FocusDaysContext)
  if (!value) throw new Error('useFocusDays must be used inside FocusDaysProvider')
  return value
}

// Null outside FocusDaysProvider (tests of Home and area detail): the card then shows 0 counted days.
export const useOptionalFocusDays = (): FocusDaysContextValue | null => useContext(FocusDaysContext)

// The target week's row and the 4 before it, whichever week a picker chooses for (next week's row may exist already).
// `recentFocusWeekStarts` adds the week each can start again in.
export const recentFocusRowsLoaded = 6

/**
 * Whether a focus picker may show its ideas: the recent counted days are loaded (or no provider is mounted). Once true
 * it stays true for the screen, so a later re-read (a synced row) never swaps the picker back to "Loading…" and loses
 * a tick.
 */
export const useRecentFocusDaysLoaded = (): boolean => {
  const loaded = useOptionalFocusDays()?.recentLoaded ?? true
  const [hasLoaded, setHasLoaded] = useState(loaded)
  useEffect(() => {
    if (loaded) setHasLoaded(true)
  }, [loaded])
  return hasLoaded || loaded
}

const countingRowOf = (focus: FocusToday) => (focus.kind === 'active' ? focus : focus.kind === 'startsTomorrow' ? focus.current : null)

// Counted focus days (architecture 5.3.6, focus-detail 15): reads the counting week's rows, adds the automatic days
// from Health's step totals, and marks or undoes a day through Hirao's rule. Must sit inside CheckInProvider.
export const useFocusDaysState = (openStore: () => Promise<FocusDaysStore>): FocusDaysContextValue => {
  const { status: onboardingStatus, completed, healthConsent, answers, services } = useOnboarding()
  const { wheelchair } = answers.profile
  const weekly = useOptionalWeeklyReview()
  const { checkInDay, health, healthEraseCount } = useCheckIn()
  const hasConsent = canCalculateScore(healthConsent)
  const [refreshedAt, setRefreshedAt] = useState(() => services.now())
  const [status, setStatus] = useState<FocusDaysStatus>('loading')
  const [days, setDays] = useState<readonly FocusDay[]>([])
  // The rows as the last write left them (RF-52): a queued write reads this, not the `days` of the render it was
  // tapped in, so a second quick tap sees the first tap's row.
  const daysRef = useRef<readonly FocusDay[]>([])
  // The week `days` were read for. Undefined: nothing was read yet.
  const [readWeekKey, setReadWeekKey] = useState<string | null | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)
  const [retries, setRetries] = useState(0)
  const [toast, setToast] = useState<FocusSavedToast | null>(null)
  // The counted days of the latest focus rows; see `recentDays` below.
  const [history, setHistory] = useState<readonly FocusDay[]>([])
  const [isHistoryUnread, setIsHistoryUnread] = useState(false)
  const storeRef = useRef<FocusDaysStore | null>(null)
  const writes = useRef<Promise<unknown>>(Promise.resolve())

  const storeDays = useCallback((next: readonly FocusDay[]) => {
    daysRef.current = next
    setDays(next)
  }, [])

  const clock = useMemo(() => focusClockFor(refreshedAt), [refreshedAt])
  const rows = weekly?.status === 'ready' ? weekly.data.focus : null
  const weeks = weekly?.status === 'ready' ? weekly.data.weeks : null
  const { history: reviewDays } = useReviewDays()
  const isReadyToLoad = onboardingStatus === 'ready' && completed && hasConsent && weekly?.status === 'ready'
  const recentStarts = rows ? recentFocusWeekStarts(rows, reviewDays, recentFocusRowsLoaded) : []
  const recentKey = recentStarts.join(',')
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const recentLoaded = isReadyToLoad && loadedKey === recentKey
  // A focus saved for tomorrow has no days to wait for, so today's doesn't go away while they are read.
  const loadedStarts = loadedKey?.split(',')
  const areDaysLoaded = isReadyToLoad && loadedStarts !== undefined && recentStarts.every((start) => start > clock.today || loadedStarts.includes(start))
  const carry = useCarry(clock.today, { isLoaded: areDaysLoaded, days: isHistoryUnread ? null : history })
  const todaysRows = useMemo(
    () => (rows && weeks ? focusRowsOn({ focus: rows, weeks }, clock.today, reviewDays, carry.offer) : []),
    [rows, weeks, clock.today, reviewDays, carry.offer],
  )
  const focus = useMemo(
    () => (rows && weeks ? focusTodayFor({ focus: rows, weeks }, clock.today, wheelchair, reviewDays, todaysRows) : ({ kind: 'none' } as const)),
    [rows, weeks, clock.today, wheelchair, reviewDays, todaysRows],
  )
  const counting = countingRowOf(focus)
  const week = useMemo(
    () => (counting ? focusWeekFor(counting.row, todaysRows, reviewDays, counting.idea) : null),
    [counting, todaysRows, reviewDays],
  )
  const check = counting?.idea.check ?? null
  const weekKey = week ? JSON.stringify(week) : null

  const refresh = useCallback(() => setRefreshedAt(services.now()), [services])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') refresh()
    })
    return () => subscription.remove()
  }, [refresh])

  // A page left open over 04:00: the focus moves on with the check-in day, so its days and buttons do too (RF-292).
  useEffect(() => {
    if (clock.today !== checkInDay) refresh()
  }, [clock.today, checkInDay, refresh])

  useEffect(() => {
    if (!isReadyToLoad) return undefined
    // Whether there is a focus isn't known yet: still loading, so the weekly review doesn't open with 0 days.
    if (!week && carry.isPending) return undefined
    if (!week) {
      storeDays([])
      setReadWeekKey(null)
      setStatus('ready')
      return undefined
    }
    let isActive = true
    const load = async () => {
      try {
        const store = await openStore()
        let loaded = await store.listFocusDays(week.weekStart)
        // Health on, an automatic idea: days whose step total reached the number count by themselves (K6). Never
        // removes a day; a failed insert leaves the tap path working, so it is only logged. Without a valid health agreement they wait (RF-250).
        const automatic = check ? automaticFocusDays(week, check, stepMeasuresFor(health), loaded, clock) : []
        if (automatic.length > 0) {
          try {
            loaded = [...loaded, ...(await store.insertFocusDays(automatic, { unlessHealthErasedSince: healthEraseCount }))]
          } catch (error) {
            if (healthSaveRefusalOf(error) === null) logStorageFailure('focusDays', error)
          }
        }
        if (!isActive) return
        storeRef.current = store
        storeDays(loaded)
        setReadWeekKey(weekKey)
        setStatus('ready')
      } catch (error) {
        logStorageFailure('focusDays', error)
        if (!isActive) return
        setReadWeekKey(weekKey)
        setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `weekKey` covers `week`, which is a new object more often
  }, [isReadyToLoad, openStore, weekKey, carry.isPending, check, health, healthEraseCount, clock, attempt, storeDays])

  // Rows from another phone: read again, also when no focus counts now, for the history below.
  useEffect(() => {
    if (!isReadyToLoad) return undefined
    let isActive = true
    let unsubscribe: (() => void) | undefined
    openStore().then(
      (store) => {
        if (isActive) unsubscribe = store.onExternalChange?.(() => setAttempt((value) => value + 1))
      },
      // The load above logs it. "Try again" comes here too.
      () => undefined,
    )
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [isReadyToLoad, openStore, retries])

  // One write at a time, in tap order: a second tap waits for the first and reads `daysRef`, so the rule sees the
  // stored rows.
  const enqueue = useCallback(<T,>(write: () => Promise<T>): Promise<T> => {
    const next = writes.current.then(write, write)
    writes.current = next.catch(() => undefined)
    return next
  }, [])

  const readFocusDays = useCallback(async (weekStart: string) => (await openStore()).listFocusDays(weekStart), [openStore])

  const mark = useCallback(
    (day: string) =>
      enqueue(async () => {
        const store = storeRef.current
        if (!store || !week) throw new Error('Focus days are not loaded')
        const row = markFocusDay(week, daysRef.current, day, clock)
        // Already counted, by a quick second tap for example.
        if (!row) {
          await store.requireAgreement()
          return true
        }
        const stored = await store.insertFocusDays([row], { unlessHealthErasedSince: healthEraseCount })
        storeDays([...daysRef.current, ...stored])
        // Also here: once the review ends this focus, its days come only from the history.
        setHistory((known) => [...known.filter((day) => !stored.some(({ id }) => id === day.id)), ...stored])
        return stored.length > 0
      }),
    [enqueue, storeDays, week, clock, healthEraseCount],
  )

  const undo = useCallback(
    (day: string) =>
      enqueue(async () => {
        const store = storeRef.current
        if (!store || !week) throw new Error('Focus days are not loaded')
        const ids = focusDaysToUndo(week, daysRef.current, day, clock).map((row) => row.id)
        if (ids.length === 0) return
        await store.tombstoneFocusDays(ids)
        storeDays(daysRef.current.filter((row) => !ids.includes(row.id)))
        setHistory((known) => known.filter((row) => !ids.includes(row.id)))
      }),
    [enqueue, storeDays, week, clock],
  )

  // Weekly review 8.1: the counted days of the latest focus rows, for the one-off hold-back. A failed read is logged and
  // leaves it empty, so marking days still works.
  useEffect(() => {
    if (!isReadyToLoad) {
      setHistory([])
      setLoadedKey(null)
      return undefined
    }
    if (recentKey === '') {
      setHistory([])
      setLoadedKey('')
      return undefined
    }
    let isActive = true
    const load = async () => {
      try {
        const store = await openStore()
        const loaded = await Promise.all(recentKey.split(',').map((weekStart) => store.listFocusDays(weekStart)))
        if (!isActive) return
        setHistory(loaded.flat())
        setIsHistoryUnread(false)
        setLoadedKey(recentKey)
      } catch (error) {
        logStorageFailure('focusDays', error)
        if (!isActive) return
        setHistory([])
        setIsHistoryUnread(true)
        setLoadedKey(recentKey)
      }
    }
    void load()
    return () => {
      isActive = false
    }
  }, [isReadyToLoad, openStore, recentKey, attempt])
  const recentDays = useMemo(
    () => (week ? [...history.filter((day) => day.weekStart !== week.weekStart), ...days] : history),
    [history, week, days],
  )

  const view = useMemo(() => (week ? focusDayView(week, days, clock) : null), [week, days, clock])

  // The focus is in the weekly review's data: without it there is nothing to load, now or later.
  const hasNoFocusRows = weekly?.status === 'error'
  const retryWeekly = weekly?.retry
  const retry = () => {
    if (hasNoFocusRows) retryWeekly?.()
    setAttempt((value) => value + 1)
    setRetries((value) => value + 1)
  }

  return {
    status: hasNoFocusRows ? 'error' : isReadyToLoad && !carry.isPending ? status : 'loading',
    clock,
    focus,
    week,
    days,
    areDaysRead: readWeekKey === weekKey,
    recentDays,
    recentLoaded,
    carry,
    view,
    readFocusDays,
    mark,
    undo,
    refresh,
    retry,
    toast,
    showToast: setToast,
    dismissToast: () => setToast(null),
  }
}
