import { checkInDayFor } from '@tothe100/core-scoring'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usableHistory, type ReviewDayEntry, type ReviewDayHistory, type ReviewDays, type ReviewDaysStore } from '../reviewDays'
import { logStorageFailure } from '../storageFailureLog'
import { useExternalReload } from './useExternalReload'
import { useOnboarding } from './useOnboarding'

// TODO(Sulaman): mount ReviewDaysProvider with the `review_days` store once RF-210 R3 is there. Until then nothing is
// stored, and the day can't be changed.
/** The stored history and a way to change it. Null without a provider: the day from setup. */
export const ReviewDaysContext = createContext<ReviewDays | null>(null)

const nothingStored: ReviewDayHistory = []
const doNothing = () => undefined

export const useReviewDays = (): ReviewDays => {
  const stored = useContext(ReviewDaysContext)
  const { answers, services } = useOnboarding()
  const setupDay = answers.rhythm.reviewDay
  const today = checkInDayFor(services.now())
  const status = stored?.status ?? 'ready'
  const storedHistory = stored?.status === 'ready' ? stored.history : nothingStored
  const history = useMemo(() => usableHistory(storedHistory, today, setupDay), [storedHistory, today, setupDay])
  const change = stored?.status === 'ready' ? stored.change : null
  const retry = stored?.retry ?? doNothing
  return useMemo(() => ({ status, history, change, retry }), [status, history, change, retry])
}

type StoredReviewDays = Pick<ReviewDays, 'status' | 'history'>

/** The value of ReviewDaysContext on top of a store. `history` is empty while nothing is stored (see `useReviewDays`). */
export const useReviewDaysState = (openStore: () => Promise<ReviewDaysStore>): ReviewDays => {
  const [value, setValue] = useState<StoredReviewDays>({ status: 'loading', history: nothingStored })
  const [attempt, setAttempt] = useState(0)
  const storeRef = useRef<ReviewDaysStore | null>(null)
  const localWrites = useRef<Promise<unknown>>(Promise.resolve())

  const apply = useCallback((history: ReviewDayHistory) => setValue({ status: 'ready', history }), [])

  useEffect(() => {
    let isActive = true
    const open = async () => {
      try {
        const store = await openStore()
        storeRef.current = store
        const history = await store.load()
        if (isActive) apply(history)
      } catch (error) {
        logStorageFailure('reviewDays', error)
        if (isActive) setValue({ status: 'error', history: nothingStored })
      }
    }
    void open()
    return () => {
      isActive = false
    }
  }, [apply, attempt, openStore])

  const load = useCallback((store: ReviewDaysStore) => store.load(), [])
  useExternalReload({ isReady: value.status === 'ready', storeRef, localWrites, load, apply })

  const change = useCallback(
    (entry: ReviewDayEntry): Promise<boolean> => {
      const store = storeRef.current
      if (!store) return Promise.resolve(false)
      // One at a time, in the order of the taps.
      const write = localWrites.current.then(async () => {
        try {
          await store.change(entry)
          apply(await store.load())
          return true
        } catch (error) {
          logStorageFailure('reviewDays', error)
          return false
        }
      })
      localWrites.current = write
      return write
    },
    [apply],
  )

  const hasFailed = value.status === 'error'
  const retry = useCallback(() => {
    if (!hasFailed) return
    setValue({ status: 'loading', history: nothingStored })
    setAttempt((count) => count + 1)
  }, [hasFailed])

  return useMemo(() => ({ ...value, change, retry }), [value, change, retry])
}
