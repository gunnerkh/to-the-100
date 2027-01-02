import type { HealthProfileDetail } from '@tothe100/platform-health'
import { useEffect, useState } from 'react'
import { profileFromHealthWaitMs } from '../consts'
import type { ProfileAnswers } from '../onboardingAnswers'
import { canReadHealth } from '../onboardingFlow'
import type { FoundInHealthApp } from '../profileFromHealth'
import { useOnboarding } from './useOnboarding'

// The person's own answer about the wheelchair isn't questioned, and "Prefer not to say" is an answer (profile 10).
const wantedOf = ({ sex, wheelchair }: ProfileAnswers): HealthProfileDetail[] => [
  'birthYear',
  ...(sex === 'unspecified' ? [] : (['sex'] as const)),
  'heightCm',
  ...(wheelchair === null ? (['wheelchair'] as const) : []),
]

/**
 * The details in the health app that Profile asks about, read once when it opens. Profile waits while `isFinding`, so the card
 * never appears on an open page. Null: nothing to ask, and no reason is given.
 */
export const useProfileFromHealth = (): { isFinding: boolean; found: FoundInHealthApp | null } => {
  const { answers, healthConsent, services } = useOnboarding()
  const [opening] = useState(() => ({ source: canReadHealth(healthConsent, answers) ? services.profileFromHealth : undefined, wanted: wantedOf(answers.profile) }))
  const [result, setResult] = useState<{ isFinding: boolean; found: FoundInHealthApp | null }>({ isFinding: opening.source !== undefined, found: null })

  useEffect(() => {
    const { source, wanted } = opening
    if (!source) return undefined
    let isWanted = true
    const finish = (found: FoundInHealthApp | null) => {
      if (!isWanted) return
      isWanted = false
      setResult({ isFinding: false, found })
    }
    const timer = setTimeout(() => finish(null), profileFromHealthWaitMs)
    source.find(wanted, () => isWanted).then(finish, () => finish(null))
    return () => {
      isWanted = false
      clearTimeout(timer)
    }
  }, [opening])

  return result
}
