import { useCallback, useEffect, useState } from 'react'

// `hidden`: the box was tapped; the space stays, so nothing moves under a finger. `answered`: a button was tapped since,
// and a save error may take the space.
type TickBoxMessageState = 'none' | 'shown' | 'hidden' | 'answered'

/** "Tick the box" on the agreement screens (RF-179): a tap on the box hides it, but the box and the buttons stay where they are. */
export const useTickBoxMessage = (hasSaveError: boolean) => {
  const [state, setState] = useState<TickBoxMessageState>('none')

  useEffect(() => {
    if (hasSaveError) setState((current) => (current === 'answered' ? 'none' : current))
  }, [hasSaveError])

  const isShown = state === 'shown'
  const showsSaveError = hasSaveError && (state === 'none' || state === 'answered')
  return {
    isShown,
    // Only the message's empty space is there: draw `StatusMessageRoom`, with a key of its own.
    hasRoom: (state === 'hidden' || state === 'answered') && !showsSaveError,
    // An error from before the box was tapped doesn't come back into the space.
    showsSaveError,
    show: () => setState('shown'),
    onBoxTap: () => setState((current) => (current === 'shown' ? 'hidden' : current)),
    onAnswer: () => setState((current) => (current === 'none' ? current : 'answered')),
    dropSpace: useCallback(() => setState((current) => (current === 'shown' ? current : 'none')), []),
  }
}
