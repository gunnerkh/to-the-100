import { useCallback, useRef, useState } from 'react'
import type { CheckInToastPlace } from './useCheckIn'
import { newNotice, type Notice } from './useReadOnShow'

export type LogNotSaved = { place: CheckInToastPlace; notice: Notice }

export type LogNotSavedState = {
  // "What you just logged wasn't saved.": a Snap or say log whose save failed after its screen was closed. In memory
  // only, so it is gone after a restart, and with the providers for another account or after a wipe (Dr. Fatima).
  logNotSaved: LogNotSaved | null
  // Call it when a save starts. What it returns says that the save failed; after a health erase since then it says nothing.
  watchLogSave: () => (place: CheckInToastPlace) => void
  // The check-in closed with the message still on it: it waits on Home.
  moveLogNotSavedToHome: () => void
  dismissLogNotSaved: () => void
}

export const useLogNotSaved = (): LogNotSavedState & { forgetLogs: () => void } => {
  const [logNotSaved, setLogNotSaved] = useState<LogNotSaved | null>(null)
  const eraseCount = useRef(0)

  const watchLogSave = useCallback(() => {
    const countAtStart = eraseCount.current
    return (place: CheckInToastPlace) => {
      if (eraseCount.current === countAtStart) setLogNotSaved({ place, notice: newNotice() })
    }
  }, [])
  const moveLogNotSavedToHome = useCallback(() => setLogNotSaved((current) => current && { ...current, place: 'home' }), [])
  const dismissLogNotSaved = useCallback(() => setLogNotSaved(null), [])
  // The health information was deleted: the message, and any log still being saved, belong to it.
  const forgetLogs = useCallback(() => {
    eraseCount.current += 1
    setLogNotSaved(null)
  }, [])

  return { logNotSaved, watchLogSave, moveLogNotSavedToHome, dismissLogNotSaved, forgetLogs }
}
