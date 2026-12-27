import { useEffect } from 'react'
import { useOnboarding } from '../../../hooks'
import { canCalculateScore } from '../../../onboardingFlow'

/** E10: closes to Home when the health agreement is off, at open (a deep link) or while open. Returns whether it is on. */
export const useHomeWithoutConsent = (onHome: () => void): boolean => {
  const { healthConsent } = useOnboarding()
  const hasConsent = canCalculateScore(healthConsent)
  useEffect(() => {
    if (hasConsent) return undefined
    // A frame later: an open window closes first, and is not removed together with the screen (AppModal).
    const frame = requestAnimationFrame(onHome)
    return () => cancelAnimationFrame(frame)
  }, [hasConsent, onHome])
  return hasConsent
}
