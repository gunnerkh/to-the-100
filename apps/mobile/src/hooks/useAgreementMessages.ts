import { useCallback, useEffect, useState } from 'react'
import { newNotice, type Notice } from './useReadOnShow'

// A message that was given, or the space it leaves so that nothing moves under a finger. `hidden`: "Tick the box" after a
// tap on the box. `answered`: a button was tapped since, and a save error may take the space.
type Given<Failure extends string> = { kind: 'tickBox' | Failure; phase: 'shown' | 'hidden' | 'answered' }

/**
 * The one message on the agreement screens: "Tick the box", or `failure`, the answer that could not be saved (RF-179). A
 * hidden message keeps its space until another takes it or the person leaves.
 */
export const useAgreementMessages = <Failure extends string>(failure: Failure | null) => {
  const [given, setGiven] = useState<Given<Failure> | null>(null)
  const [tickBoxNotice, setTickBoxNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (failure !== null) setGiven((current) => (current?.phase === 'answered' ? null : current))
  }, [failure])

  const isTickBoxShown = given?.phase === 'shown'
  // An error from before the box was tapped doesn't come back into the space.
  const shownFailure = given === null || given.phase === 'answered' ? failure : null
  return {
    isTickBoxShown,
    // Each tap without a tick has its own, so that each one is answered.
    tickBoxNotice,
    shownFailure,
    // Whose empty space is there: draw `StatusMessageRoom`, with a key of its own.
    room: given === null || isTickBoxShown || shownFailure !== null ? null : given.kind,
    showTickBox: () => {
      setGiven({ kind: 'tickBox', phase: 'shown' })
      setTickBoxNotice(newNotice())
    },
    onBoxTap: () => setGiven((current) => (current?.phase === 'shown' ? { ...current, phase: 'hidden' } : current)),
    // An answer is being saved: call it together with clearing `failure`.
    onAnswer: () =>
      setGiven((current) => {
        const kind = current?.kind ?? failure
        return kind === null ? null : { kind, phase: 'answered' }
      }),
    dropSpace: useCallback(() => setGiven((current) => (current?.phase === 'shown' ? current : null)), []),
  }
}
