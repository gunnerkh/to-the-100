import { useLocalSearchParams, useRouter } from 'expo-router'
import { hrefForAreaLink } from '../areaRoutes'
import { ScoreInfoScreen } from '../components'
import { useConnectStepReturn } from '../hooks'

// How your score works (pillar-detail 14). `?section=whatChanged` ("See what changed") opens it scrolled to What changed
// this week (14.4).
const ScoreInfoRoute = () => {
  const router = useRouter()
  // The health agreement opened from here can show the Connect step.
  const connectStepReturn = useConnectStepReturn()
  const { section } = useLocalSearchParams<{ section?: string }>()
  return (
    <ScoreInfoScreen
      connectStepReturn={connectStepReturn}
      section={section === 'whatChanged' ? 'whatChanged' : undefined}
      onOpen={(link) => router.push(hrefForAreaLink(link))}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  )
}

export default ScoreInfoRoute
