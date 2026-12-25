import { NavigationContext } from 'expo-router/react-navigation'
import { useContext, useEffect, useState } from 'react'

/** False until this screen is in front for the first time, then true. Without navigation (component tests) always true. */
export const useWasInFront = (): boolean => {
  const navigation = useContext(NavigationContext)
  const [wasInFront, setWasInFront] = useState(!navigation)
  useEffect(() => {
    if (wasInFront || !navigation) return undefined
    if (navigation.isFocused()) {
      setWasInFront(true)
      return undefined
    }
    return navigation.addListener('focus', () => setWasInFront(true))
  }, [navigation, wasInFront])
  return wasInFront
}
