import { useEffect, useState } from 'react'
import { useOnboarding } from '../../hooks'
import type { ReminderKind, ReminderTaps } from '../../notificationServices'
import { canCalculateScore } from '../../onboardingFlow'

export type ReminderTapRouterProps = {
  taps: ReminderTaps
  /** Opens the check-in (NT1) or the weekly review (NT2). */
  onOpen: (kind: ReminderKind) => void
}

/**
 * A tap on a reminder opens the check-in or the weekly review (NT1, NT2). Renders nothing. A tap that started the app
 * waits until onboarding has loaded. Before onboarding is finished nothing opens (no reminder should exist then), and
 * the weekly review only with the health-data consent: without it the app stays on Home. App lock asks first; its
 * screen covers the stack, so the screen opened here is shown after unlock (PD5).
 */
export const ReminderTapRouter = ({ taps, onOpen }: ReminderTapRouterProps) => {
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
    if (!pending || status !== 'ready') return
    setPending(null)
    if (!completed) return
    if (pending === 'weeklyReview' && !canCalculateScore(healthConsent)) return
    onOpen(pending)
  }, [pending, status, completed, healthConsent, onOpen])

  return null
}
