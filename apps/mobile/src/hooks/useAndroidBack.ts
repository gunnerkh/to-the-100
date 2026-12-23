import { useEffect, useRef } from 'react'
import { BackHandler } from 'react-native'

/**
 * Android Back for a whole screen; the system's own Back never runs. Android asks the newest listener first, so this
 * one is added once: adding it again on a redraw would take Back from a screen opened on top, such as Need help (RF-148).
 */
export const useAndroidBack = (onBack: () => void): void => {
  const latest = useRef(onBack)
  latest.current = onBack
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current()
      return true
    })
    return () => subscription.remove()
  }, [])
}
