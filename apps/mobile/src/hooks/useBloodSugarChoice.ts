import { healthSaveRefusalOf, type HealthSaveRefusal } from '@tothe100/platform-storage'
import { useLayoutEffect, useRef, useState } from 'react'
import type { SavedReadings } from '../savedReadings'
import { newNotice, type Notice } from './useReadOnShow'
import { useSavedReadings } from './useSavedReadings'

export type SaveBloodSugarChoice = (isLeftOut: boolean) => Promise<void>

type SavedChoice = { isLeftOut: boolean; readings: SavedReadings | null }

export type BloodSugarChoice = {
  isLeftOut: boolean
  // The last one saved here, a new object each time. Null before that.
  savedChoice: { isLeftOut: boolean } | null
  saveError: Notice | null
  // Never rejects: a failed save sets `saveError`, one the health agreement refused calls `onRefused`.
  choose: (isLeftOut: boolean) => Promise<void>
}

// One save after the other, so the last tap wins. For the whole app: the switch on the entry page and the link on the
// Health numbers page save the same choice.
const saveOrder: { last: Promise<void> } = { last: Promise.resolve() }

/**
 * "Leave blood sugar out of my score" (health-numbers 5.2). `unreadIsLeftOut` is used until the saved readings are read.
 * `onRefused`: nothing was stored and the choice is as it was (RF-250). Called once for several quick taps.
 */
export const useBloodSugarChoice = (save: SaveBloodSugarChoice, onRefused: (refusedAs: HealthSaveRefusal) => void, unreadIsLeftOut = false): BloodSugarChoice => {
  const saved = useSavedReadings()
  const readings = saved?.isRead ? saved.readings : null
  const [savedChoice, setSavedChoice] = useState<SavedChoice | null>(null)
  const [saveError, setSaveError] = useState<Notice | null>(null)
  // They can be read again while a save runs, and that read can still have the old choice.
  const latestReadings = useRef(readings)
  useLayoutEffect(() => {
    latestReadings.current = readings
  }, [readings])

  const choices = useRef(0)
  const choose = async (isLeftOut: boolean) => {
    choices.current += 1
    const own = choices.current
    setSaveError(null)
    const saving = saveOrder.last.then(() => save(isLeftOut))
    saveOrder.last = saving.catch(() => undefined)
    try {
      await saving
      setSavedChoice({ isLeftOut, readings: latestReadings.current })
      // An earlier tap can have failed after this one was made.
      setSaveError(null)
    } catch (error) {
      const refusedAs = healthSaveRefusalOf(error)
      if (!refusedAs) setSaveError(newNotice())
      // A later tap has its own answer.
      else if (own === choices.current) {
        // Of an earlier tap: "Try again" would stand beside the reason.
        setSaveError(null)
        onRefused(refusedAs)
      }
    }
  }

  // The choice made here stands until the readings are read again: that read can fail, or bring another phone's choice.
  const isChoiceNewer = savedChoice !== null && savedChoice.readings === readings
  return {
    isLeftOut: isChoiceNewer ? savedChoice.isLeftOut : (readings?.bloodSugarLeftOut ?? unreadIsLeftOut),
    savedChoice,
    saveError,
    choose,
  }
}
