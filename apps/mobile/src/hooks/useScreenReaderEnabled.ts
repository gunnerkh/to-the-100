import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

// True while VoiceOver or TalkBack is on. Lists never scroll by themselves then; focus moves instead.
export const useScreenReaderEnabled = (): boolean => {
  const [isEnabled, setIsEnabled] = useState(false)

  useEffect(() => {
    let isActive = true
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (isActive) setIsEnabled(value)
    })
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setIsEnabled)
    return () => {
      isActive = false
      subscription.remove()
    }
  }, [])

  return isEnabled
}
