import { healthSaveRefusalOf, isHealthErasedError } from '@tothe100/platform-storage'
import { useCallback, useRef, useState } from 'react'
import type { HealthEraseGuard } from '../weeklyReviewStore'
import { newNotice, type Notice } from './useReadOnShow'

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
  // Not an answer (where the person is in the review): the same message isn't read again for it (RF-186), and the message about
  // an answer stays when it is saved.
  isBookkeeping?: boolean
}

export type AnswersRead<Answers> = { answers: Answers; eraseCount: number | undefined }

type StoredAnswersOptions<Store, Answers> = {
  initial: Answers
  // Must be stable (useCallback). `current`: the answers in memory.
  read: (store: Store, current: Answers) => Promise<Answers>
}

type Unsaved<Store, Answers> = {
  change: AnswersChange<Store, Answers>
  dropSince: number | null | undefined
  // The answers it is made on, and their erase count: those on screen at the tap, or the stored ones once read again.
  before: Answers
  savedFrom: number | undefined
  isMadeAgain: boolean
}

/** For the `catch` of a save: false for a failure with its own notice. A refusal by the health agreement goes on to the page (RF-250). */
export const falseUnlessRefused = (error: unknown): false => {
  if (healthSaveRefusalOf(error) !== null) throw error
  return false
}

/**
 * Answers held in memory and saved one change at a time, in order (RF-165). Each save carries the health erase count of
 * the answers it was made on. When it is refused, a delete came in between: the stored answers are read again and only
 * the new change is made on them, so nothing deleted is saved again from memory. Refused twice is a normal save error.
 */
export const useStoredAnswers = <Store extends ErasableStore, Answers>({ initial, read }: StoredAnswersOptions<Store, Answers>) => {
  const [answers, setAnswers] = useState<Answers>(initial)
  const [saveErrorNotice, setSaveErrorNotice] = useState<Notice | null>(null)
  // The message is about an answer: only a later answer that is saved takes it away.
  const isAboutAnswer = useRef(false)
  const storeRef = useRef<Store | null>(null)
  const answersRef = useRef<Answers>(initial)
  // The erase count of the answers in `answersRef`.
  const eraseCount = useRef<number | undefined>(undefined)
  // Changes in `answersRef` that are not stored yet, oldest first.
  const unsaved = useRef<Unsaved<Store, Answers>[]>([])
  const localWrites = useRef<Promise<void>>(Promise.resolve())
  // The stored answers may have changed, and they could not be read. The next answer reads them first.
  const isReadMissed = useRef(false)

  const show = useCallback((next: Answers) => {
    answersRef.current = next
    setAnswers(next)
  }, [])

  const setStored = useCallback(
    ({ answers: stored, eraseCount: count }: AnswersRead<Answers>) => {
      isReadMissed.current = false
      eraseCount.current = count
      show(stored)
    },
    [show],
  )

  const readStored = useCallback(
    async (store: Store): Promise<AnswersRead<Answers>> => {
      try {
        const count = await store.readHealthEraseCount?.()
        return { answers: await read(store, answersRef.current), eraseCount: count }
      } catch (error) {
        isReadMissed.current = true
        throw error
      }
    },
    [read],
  )

  // Reads the stored answers and makes the changes still waiting again on them, so they are also saved from them.
  const readAgain = useCallback(
    async (store: Store): Promise<void> => {
      const stored = await readStored(store)
      let current = stored.answers
      for (const entry of unsaved.current) {
        if (entry.dropSince !== null && entry.dropSince !== stored.eraseCount) continue
        Object.assign(entry, { before: current, savedFrom: stored.eraseCount, isMadeAgain: true })
        current = entry.change.apply(current)
      }
      setStored({ ...stored, answers: current })
    },
    [readStored, setStored],
  )

  // When not even the stored answers can be read: the answers from before a change that wasn't saved, with the later ones.
  const showWithout = useCallback(
    ({ before }: Unsaved<Store, Answers>) => {
      let current = before
      for (const entry of unsaved.current) {
        entry.before = current
        current = entry.change.apply(current)
      }
      show(current)
    },
    [show],
  )

  // Resolves false when the change was dropped after an erase; rejects when it could not be saved, also when the health
  // agreement refused it (`healthSaveRefusalOf`), then without a notice.
  const commit = useCallback(
    (change: AnswersChange<Store, Answers>): Promise<boolean> => {
      const store = storeRef.current
      if (!store) return Promise.reject(new Error('The store is not open'))
      const before = answersRef.current
      const savedFrom = eraseCount.current
      const { dropAfterErase = false } = change
      const dropSince = typeof dropAfterErase === 'object' ? dropAfterErase.since : dropAfterErase ? savedFrom : null
      // The answers on screen are already from after the erase this change must not outlive.
      if (typeof dropSince === 'number' && savedFrom !== undefined && savedFrom > dropSince) return Promise.resolve(false)
      const entry: Unsaved<Store, Answers> = { change, dropSince, before, savedFrom, isMadeAgain: false }
      // Answers of one tap that fail together are one failure.
      const isSameFailure = change.isBookkeeping || unsaved.current.some((other) => !other.change.isBookkeeping)
      unsaved.current = [...unsaved.current, entry]
      show(change.apply(before))

      const save = async () => {
        // Made again, it may have nothing left to do: removing something that is gone.
        if (entry.isMadeAgain && change.apply(entry.before) === entry.before) return
        await change.save(store, entry.before, { unlessHealthErasedSince: entry.savedFrom })
      }
      const isDropped = () => dropSince !== null && dropSince !== eraseCount.current
      const write = async (): Promise<boolean> => {
        if (isReadMissed.current) {
          await readAgain(store)
          if (isDropped()) return false
        }
        try {
          await save()
          return true
        } catch (error) {
          if (!isHealthErasedError(error)) throw error
        }
        await readAgain(store)
        if (isDropped()) return false
        await save()
        return true
      }
      const isDone = () => {
        unsaved.current = unsaved.current.filter((other) => other !== entry)
      }
      const next = localWrites.current.then(write)
      const settled = next.then(
        () => {
          isDone()
          if (change.isBookkeeping && isAboutAnswer.current) return
          isAboutAnswer.current = false
          setSaveErrorNotice(null)
        },
        // The screen then shows what is really stored.
        async (error: unknown) => {
          isDone()
          // Not one to try again: whoever saved it says why (RF-250).
          if (healthSaveRefusalOf(error) === null) {
            if (!change.isBookkeeping) isAboutAnswer.current = true
            setSaveErrorNotice((current) => (isSameFailure && current ? current : newNotice()))
          }
          await readAgain(store).catch(() => showWithout(entry))
        },
      )
      localWrites.current = settled
      // Only once the answers in memory are the stored ones again: "Done" counts them, and a message mustn't come before them.
      return settled.then(() => next)
    },
    [readAgain, show, showWithout],
  )

  // After everything that is being saved. Resolves false when the answers could not be read: the old ones then stay,
  // and the next answer reads again before it is saved.
  const reload = useCallback((): Promise<boolean> => {
    const next = localWrites.current
      .then(async () => {
        if (storeRef.current) await readAgain(storeRef.current)
        return true
      })
      .catch(() => false)
    localWrites.current = next.then(() => undefined)
    return next
  }, [readAgain])

  // A save by another store that also changes these answers: after everything that is being saved, and before what comes later,
  // which is then made on the answers as they are stored. Rejects when it fails. When only the read after it fails, the save
  // counts, and the next answer is not saved before the read works: a list made on the old answers would undo part of this save.
  const saveTogether = useCallback(
    <Result>(save: () => Promise<Result>): Promise<Result> => {
      const next = localWrites.current.then(save)
      const settled = next.then(() => (storeRef.current ? readAgain(storeRef.current) : undefined)).catch(() => undefined)
      localWrites.current = settled
      return settled.then(() => next)
    },
    [readAgain],
  )

  const eraseCountNow = useCallback(() => eraseCount.current, [])

  return { answers, answersRef, storeRef, localWrites, saveError: saveErrorNotice !== null, saveErrorNotice, commit, readStored, setStored, reload, saveTogether, eraseCountNow }
}
