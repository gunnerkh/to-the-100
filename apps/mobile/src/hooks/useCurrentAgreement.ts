import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import type { HealthAgreementSource, WorkoutsRead } from '../healthWorkouts'

/**
 * Keeps the agreement days of the workouts in memory current. Answers from another phone can arrive after the reading, and a
 * "no" together with the next "yes" leaves health information on, so nothing else would load again (scoring spec 6.4).
 */
export const useCurrentAgreement = (source: HealthAgreementSource | undefined, workoutsRead: WorkoutsRead | null, setWorkoutsRead: Dispatch<SetStateAction<WorkoutsRead | null>>) => {
  const [changeCount, setChangeCount] = useState(0)
  useEffect(() => source?.onChange(() => setChangeCount((count) => count + 1)), [source])

  // Also after each reading: it can have asked for the days just before a change.
  useEffect(() => {
    if (!source || !workoutsRead) return undefined
    let isActive = true
    source.read().then(
      (agreement) => {
        if (!isActive || JSON.stringify(agreement) === JSON.stringify(workoutsRead.agreement)) return
        // A newer reading can be waiting for its render: it stays, and gets its own answer.
        setWorkoutsRead((current) => (current === workoutsRead ? { ...workoutsRead, agreement } : current))
      },
      // The ones from the reading stay.
      () => undefined,
    )
    return () => {
      isActive = false
    }
  }, [source, workoutsRead, setWorkoutsRead, changeCount])
}
