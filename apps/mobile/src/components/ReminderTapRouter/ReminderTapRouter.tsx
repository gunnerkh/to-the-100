import { useEffect, useState } from 'react'
import { useOnboarding } from '../../hooks'
import type { AccountGateState } from '../../accountGate'
import type { ReminderKind, ReminderTaps } from '../../notificationServices'
import { canCalculateScore } from '../../onboardingFlow'

export type ReminderTapRouterProps = {
  taps: ReminderTaps
  /** The account gate (RF-126): a tap waits until it is `open`, and is dropped on `otherAccount`. */
  accountState: AccountGateState
  /** From a confirmed wipe until the app has reset (RF-140): a tap is dropped. */
  isBlocked: () => boolean
  /** Opens the check-in (NT1) or the weekly review (NT2). */
  onOpen: (kind: ReminderKind) => void
}

/**
 * A tap on a reminder opens the check-in or the weekly review (NT1, NT2). Renders nothing. A tap that started the app
 * waits until onboarding has loaded. Before onboarding is finished nothing opens (no reminder should exist then), and
 * the weekly review only with the health-data consent: without it the app stays on Home. App lock asks first; its
 * screen covers the stack, so the screen opened here is shown after unlock (PD5).
 */
export const ReminderTapRouter = ({ taps, accountState, isBlocked, onOpen }: ReminderTapRouterProps) => {
  const { status, completed, healthConsent } = useOnboarding()
  const [pending, setPending] = useState<ReminderKind | null>(null)

  useEffect(() => {
    const last = taps.last()
    if (last) {
      taps.clearLast()
      setPending(last)
    }
    return taps.subscribe(setPending)
  }, [taps])

  useEffect(() => {
    if (!pending) return
    if (isBlocked()) {
      // The system keeps the last tap too, and the remount after the reset reads it.
      taps.clearLast()
      setPending(null)
      return
    }
    // Another person's tap: it must not open the owner's check-in once the owner is back.
    if (accountState === 'otherAccount') setPending(null)
    if (accountState !== 'open' || status !== 'ready') return
    setPending(null)
    if (!completed) return
    if (pending === 'weeklyReview' && !canCalculateScore(healthConsent)) return
    onOpen(pending)
  }, [pending, accountState, isBlocked, status, completed, healthConsent, onOpen, taps])

  return null
}
