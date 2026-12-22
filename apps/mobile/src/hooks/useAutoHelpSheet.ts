import { useCallback, useEffect, useRef, useState } from 'react'
import { hasSelfHarmLanguage } from '@tothe100/core-self-harm-check'
import { useScreenHolds } from './useAccountGate'

export type AutoHelpSheetState = {
  isOpen: boolean
  // The person's own final text (a voice transcript, "Type it", onboarding "Something else"). Opens the sheet on a
  // match, at most once for this log: an edited or re-sent text never opens it again (need-help.md 4.3 item 4).
  // True when it opened the sheet now.
  check: (text: string) => boolean
  // "Back to my log": the sheet closes; the log underneath is unchanged.
  close: () => void
}

// need-help.md 4.1-4.4. Only true or false comes back from the matcher; neither the text nor the answer is kept,
// logged or sent. The open state lives in memory only, for as long as this screen is open. While the sheet is open the
// account gate covers and closes nothing (RF-126).
export const useAutoHelpSheet = (): AutoHelpSheetState => {
  const [isOpen, setIsOpen] = useState(false)
  const hasOpened = useRef(false)
  const { holdScreens, isOtherAccount } = useScreenHolds()
  const releaseScreens = useRef<() => void>(() => undefined)
  useEffect(() => () => releaseScreens.current(), [])
  const check = useCallback((text: string) => {
    if (hasOpened.current || !hasSelfHarmLanguage(text)) return false
    hasOpened.current = true
    releaseScreens.current = holdScreens()
    setIsOpen(true)
    return true
  }, [holdScreens])
  const close = useCallback(() => {
    releaseScreens.current()
    // The phone's information is someone else's by now: the sheet stays until its screen is gone, so the log never shows.
    if (!isOtherAccount()) setIsOpen(false)
  }, [isOtherAccount])
  return { isOpen, check, close }
}
