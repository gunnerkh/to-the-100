import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { noConnectStepReturn, takeConnectStepShown, type ConnectStepReturn } from '../connectStepReturn'

// For a route that opens the health agreement or the Connect step: changes when this screen comes back into view after
// the step, so it can give focus back.
export const useConnectStepReturn = (): ConnectStepReturn => {
  const [stepReturn, setStepReturn] = useState(noConnectStepReturn)
  useFocusEffect(
    useCallback(() => {
      const openedFrom = takeConnectStepShown()
      if (openedFrom) setStepReturn(({ count }) => ({ count: count + 1, openedFrom }))
    }, []),
  )
  return stepReturn
}
