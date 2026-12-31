import { calculateScore, checkInDayFor, type ScoreResult } from '@tothe100/core-scoring'
import { readHealthCoverageReport, type HealthCoverageReport } from '@tothe100/platform-health'
import { useEffect, useRef, useState } from 'react'
import type { FocusIdea } from '../consts'
import { summarizeHealth, toScoringInput } from '../firstScore'
import { hasRecentStepsFor } from '../focusDays'
import { canCalculateScore, canReadHealth } from '../onboardingFlow'
import { hasLowWeight } from '../setupAnswers'
import { firstStepIdeaFor } from '../weeklyReview'
import { useOnboarding } from './useOnboarding'

export type FirstScoreState =
  | { status: 'loading' }
  | { status: 'noConsent' }
  // `firstStep`: the library idea "Make it my focus" saves, with area detail's guards: never Body with a low BMI
  // (compliance 6.3, F3; RF-02), and only ideas offered to this person (RF-33).
  | { status: 'ready'; result: ScoreResult; firstStep: FocusIdea | null }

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
      let report: HealthCoverageReport | null = null
      if (canReadHealth(healthConsent, answers)) {
        try {
          report = await readHealthCoverageReport(services.healthAdapter, { timeZone: services.timeZone })
        } catch {
          report = null
        }
      }
      if (!isActive) return
      const now = services.now()
      const health = report ? summarizeHealth(report) : null
      const input = toScoringInput(answers, { now, country: services.region ?? '', health })
      const result = calculateScore(input)
      const firstStep = firstStepIdeaFor(result, {
        wheelchair: answers.profile.wheelchair === true,
        smokeAtHome: answers.tobacco.smokeAtHome,
        hasRecentSteps: hasRecentStepsFor(report, checkInDayFor(now)),
        drinksAlcohol: answers.alcohol === 'yes',
        // Day 1: how much the person drinks isn't known yet (RF-146).
        canOfferAlcoholFreeDay: false,
        lowBmi: hasLowWeight(answers, { periodic: [], healthWeights: [], setupDay: null, now }),
        tobaccoStatus: input.tobacco?.status ?? null,
        // Onboarding: no focus week has been counted yet.
        heldBackIdeas: [],
        typicalDay: null,
        excludeAction: null,
      })
      setState({ status: 'ready', result, firstStep })
      services.recordProductEvent?.('first_score_seen')
    }
    void load()
    return () => {
      isActive = false
    }
  }, [])

  return state
}
