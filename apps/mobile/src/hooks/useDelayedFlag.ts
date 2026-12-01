import { useEffect, useState } from 'react'

// True once `isOn` has stayed true for `delayMs`, so a short state ("Deleting…", usually under a second) doesn't
// flash on screen. False again as soon as `isOn` is false.
export const useDelayedFlag = (isOn: boolean, delayMs: number): boolean => {
  const [isShown, setIsShown] = useState(false)
  useEffect(() => {
    if (!isOn) {
      setIsShown(false)
      return undefined
    }
    const timer = setTimeout(() => setIsShown(true), delayMs)
    return () => clearTimeout(timer)
  }, [isOn, delayMs])
  return isShown
}
