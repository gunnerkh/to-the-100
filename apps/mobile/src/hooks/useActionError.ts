import { useCallback, useMemo, useState } from 'react'
import { newNotice, type Notice } from './useReadOnShow'

export type ActionError = {
  // null: nothing went wrong. `isHidden`: trying again; its space stays, so nothing moves (RF-179).
  message: { notice: Notice; isHidden: boolean } | null
  // Each time it is a new message, so it is read out again.
  show: () => void
  tryAgain: () => void
  clear: () => void
}

/** The message "That didn't go through" (`common.actionError`) under a button. */
export const useActionError = (): ActionError => {
  const [message, setMessage] = useState<ActionError['message']>(null)
  const show = useCallback(() => setMessage({ notice: newNotice(), isHidden: false }), [])
  const tryAgain = useCallback(() => setMessage((current) => current && { ...current, isHidden: true }), [])
  const clear = useCallback(() => setMessage(null), [])
  return useMemo(() => ({ message, show, tryAgain, clear }), [message, show, tryAgain, clear])
}
