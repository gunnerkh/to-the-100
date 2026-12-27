import { NavigationContext } from 'expo-router/react-navigation'
import { useContext, useEffect } from 'react'
import { useOnboarding } from '../../../hooks'
import { canCalculateScore } from '../../../onboardingFlow'

/**
 * E10: closes to Home when the health agreement is off, at open (a deep link) or while open. Under another screen it waits
 * until it is in front: "replace" acts on the screen on top. Returns whether the agreement is on.
 */
export const useHomeWithoutConsent = (onHome: () => void): boolean => {
  const { healthConsent } = useOnboarding()
  // Undefined in a test without navigation: nothing can be on top there.
  const navigation = useContext(NavigationContext)
  const hasConsent = canCalculateScore(healthConsent)
  useEffect(() => {
    if (hasConsent) return undefined
    let frame = 0
    const goHome = () => {
      cancelAnimationFrame(frame)
      // A frame later: an open window closes first, and is not removed together with the screen (AppModal).
      frame = requestAnimationFrame(onHome)
    }
    if (!navigation || navigation.isFocused()) goHome()
    const unsubscribe = navigation?.addListener('focus', goHome)
    return () => {
      cancelAnimationFrame(frame)
      unsubscribe?.()
    }
  }, [hasConsent, navigation, onHome])
  return hasConsent
}
