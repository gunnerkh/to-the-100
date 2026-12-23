import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { hrefForAreaLink } from '../areaRoutes'
import { WhyScoreMovedScreen } from '../components'
import { useConnectStepReturn } from '../hooks'

// Why your score moved (docs/design/why-score-moved.md 9), pushed from Home's "See why" on a fall (score display rules
// row 7). Deep link tothe100://why-score-moved.
const WhyScoreMovedRoute = () => {
  const router = useRouter()
  // The health agreement opened from here can show the Connect step.
  const connectStepReturn = useConnectStepReturn()
  // Counts the times the screen comes back into view, so focus returns to the area line that was opened (section 6).
  const [returnFocusKey, setReturnFocusKey] = useState(-1)
  useFocusEffect(
    useCallback(() => {
      setReturnFocusKey((key) => key + 1)
    }, []),
  )
  return (
    <WhyScoreMovedScreen
      connectStepReturn={connectStepReturn}
      returnFocusKey={Math.max(0, returnFocusKey)}
      onOpen={(link) => router.push(hrefForAreaLink(link))}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  )
}

export default WhyScoreMovedRoute
