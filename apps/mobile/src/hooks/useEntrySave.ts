import { useCallback, useRef, useState } from 'react'
import { newNotice, type Notice } from './useReadOnShow'

export type EntryMessage = { text: string; notice: Notice }

export type EntrySave = {
  // A second tap while a save runs does nothing.
  run: (save: () => Promise<void>) => void
  isSaving: () => boolean
  message: EntryMessage | null
  // Each call is read aloud, also with the same words.
  show: (text: string) => void
  clear: () => void
}

// What every entry screen of Areas to add does around its save: one at a time, and the line that says why nothing was
// saved.
export const useEntrySave = (): EntrySave => {
  const running = useRef(false)
  const [message, setMessage] = useState<EntryMessage | null>(null)
  const show = useCallback((text: string) => setMessage({ text, notice: newNotice() }), [])
  const clear = useCallback(() => setMessage(null), [])
  const run = useCallback((save: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    void save().finally(() => {
      running.current = false
    })
  }, [])
  const isSaving = useCallback(() => running.current, [])
  return { run, isSaving, message, show, clear }
}
