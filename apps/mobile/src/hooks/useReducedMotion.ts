import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

// True when the user asked the system for less motion (design README 5).
export const useReducedMotion = (): boolean => {
  const [isReduced, setIsReduced] = useState(false)

  useEffect(() => {
    let isActive = true
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (isActive) setIsReduced(value)
    })
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduced)
    return () => {
      isActive = false
      subscription.remove()
    }
  }, [])

  return isReduced
}
