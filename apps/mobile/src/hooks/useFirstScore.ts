import type { ScoreResult } from '@tothe100/core-scoring'
import { readHealthCoverageReport } from '@tothe100/platform-health'
import { useEffect, useRef, useState } from 'react'
import { calculateFirstScore, summarizeHealth, type HealthSummary } from '../firstScore'
import { canCalculateScore, canReadHealth } from '../onboardingFlow'
import { useOnboarding } from './useOnboarding'

export type FirstScoreState =
  | { status: 'loading' }
  | { status: 'noConsent' }
  | { status: 'ready'; result: ScoreResult }

// The first score reveal (screen 8, part 2). Health data is read only with consent and a connection;
// if reading fails, the score is built from the answers alone instead of showing an error.
export const useFirstScore = (): FirstScoreState => {
  const onboarding = useOnboarding()
  // The reveal is calculated once, from the answers as they were when the screen opened.
  const opened = useRef({ answers: onboarding.answers, healthConsent: onboarding.healthConsent, services: onboarding.services })
  const [state, setState] = useState<FirstScoreState>({ status: 'loading' })

  useEffect(() => {
    const { answers, healthConsent, services } = opened.current
    if (!canCalculateScore(healthConsent)) {
      setState({ status: 'noConsent' })
      return undefined
    }
    let isActive = true
    const load = async () => {
      let health: HealthSummary | null = null
      if (canReadHealth(healthConsent, answers)) {
        try {
          health = summarizeHealth(await readHealthCoverageReport(services.healthAdapter, { timeZone: services.timeZone }))
        } catch {
          health = null
        }
      }
      if (!isActive) return
      const result = calculateFirstScore(answers, { now: services.now(), country: services.region ?? '', health })
      setState({ status: 'ready', result })
    }
    void load()
    return () => {
      isActive = false
    }
  }, [])

  return state
}
