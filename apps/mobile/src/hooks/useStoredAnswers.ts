import { isHealthErasedError } from '@tothe100/platform-storage'
import { useCallback, useRef, useState } from 'react'
import type { HealthEraseGuard } from '../weeklyReviewStore'

export type ErasableStore = {
  // This phone's health erase count now. Read just before the answers, so it is never newer than they are.
  readHealthEraseCount?: () => Promise<number>
}

export type AnswersChange<Store, Answers> = {
  // The change in memory. After a health erase it runs again, on the answers read after it, so it takes everything but
  // the new answer from its argument. Returns the same object when there is nothing to change.
  apply: (answers: Answers) => Answers
  // Stores the change. `before`: the answers it was made on.
  save: (store: Store, before: Answers, guard: HealthEraseGuard) => Promise<void>
  // For what must not be made again after an erase ("Done", or what the app worked out itself): an erase since the
  // answers on screen were read, or since the count in `since`.
  dropAfterErase?: boolean | { since: number }
}

export type AnswersRead<Answers> = { answers: Answers; eraseCount: number | undefined }

type StoredAnswersOptions<Store, Answers> = {
  initial: Answers
  // Must be stable (useCallback). `current`: the answers in memory.
  read: (store: Store, current: Answers) => Promise<Answers>
}

type Unsaved<Store, Answers> = { change: AnswersChange<Store, Answers>; dropSince: number | null | undefined }

/**
 * Answers held in memory and saved one change at a time, in order (RF-165). Each save carries the health erase count of
 * the answers it was made on. When it is refused, a delete came in between: the stored answers are read again and only
 * the new change is made on them, so nothing deleted is saved again from memory. Refused twice is a normal save error.
 */
export const useStoredAnswers = <Store extends ErasableStore, Answers>({ initial, read }: StoredAnswersOptions<Store, Answers>) => {
  const [answers, setAnswers] = useState<Answers>(initial)
  const [saveError, setSaveError] = useState(false)
  const storeRef = useRef<Store | null>(null)
  const answersRef = useRef<Answers>(initial)
  // The erase count of the answers in `answersRef`.
  const eraseCount = useRef<number | undefined>(undefined)
  // Changes in `answersRef` that are not stored yet, oldest first.
  const unsaved = useRef<Unsaved<Store, Answers>[]>([])
  const localWrites = useRef<Promise<void>>(Promise.resolve())

  const show = useCallback((next: Answers) => {
    answersRef.current = next
    setAnswers(next)
  }, [])

  const setStored = useCallback(
    ({ answers: stored, eraseCount: count }: AnswersRead<Answers>) => {
      eraseCount.current = count
      show(stored)
    },
    [show],
  )

  const readStored = useCallback(
    async (store: Store): Promise<AnswersRead<Answers>> => {
      const count = await store.readHealthEraseCount?.()
      return { answers: await read(store, answersRef.current), eraseCount: count }
    },
    [read],
  )

  // Reads the stored answers and makes the changes still waiting on them. Returns what is stored.
  const readAgain = useCallback(
    async (store: Store): Promise<Answers> => {
      const stored = await readStored(store)
      const waiting = unsaved.current.filter(({ dropSince }) => dropSince === null || dropSince === stored.eraseCount)
      setStored({ ...stored, answers: waiting.reduce((current, { change }) => change.apply(current), stored.answers) })
      return stored.answers
    },
    [readStored, setStored],
  )

  // Resolves false when the change was dropped after an erase; rejects when it could not be saved.
  const commit = useCallback(
    (change: AnswersChange<Store, Answers>): Promise<boolean> => {
      const store = storeRef.current
      if (!store) return Promise.reject(new Error('The store is not open'))
      const before = answersRef.current
      const savedFrom = eraseCount.current
      const { dropAfterErase = false } = change
      const dropSince = typeof dropAfterErase === 'object' ? dropAfterErase.since : dropAfterErase ? savedFrom : null
      const entry: Unsaved<Store, Answers> = { change, dropSince }
      unsaved.current = [...unsaved.current, entry]
      show(change.apply(before))

      const write = async (): Promise<boolean> => {
        try {
          await change.save(store, before, { unlessHealthErasedSince: savedFrom })
          return true
        } catch (error) {
          if (!isHealthErasedError(error)) throw error
        }
        const stored = await readAgain(store)
        if (dropSince !== null && dropSince !== eraseCount.current) return false
        if (change.apply(stored) !== stored) await change.save(store, stored, { unlessHealthErasedSince: eraseCount.current })
        return true
      }
      const isDone = () => {
        unsaved.current = unsaved.current.filter((other) => other !== entry)
      }
      const next = localWrites.current.then(write)
      localWrites.current = next.then(
        () => {
          isDone()
          setSaveError(false)
        },
        // The screen then shows what is really stored.
        async () => {
          isDone()
          setSaveError(true)
          await readAgain(store).catch(() => undefined)
        },
      )
      return next
    },
    [readAgain, show],
  )

  return { answers, answersRef, storeRef, localWrites, saveError, commit, readStored, setStored }
}
