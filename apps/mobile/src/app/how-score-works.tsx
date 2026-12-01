import { useRouter } from 'expo-router'
import { hrefForAreaLink } from '../areaRoutes'
import { ScoreInfoScreen } from '../components'

// How your score works (pillar-detail 14). TODO(Sulaman): `?section=whatChanged` scrolls to What changed this week
// once that section is built.
const ScoreInfoRoute = () => {
  const router = useRouter()
  return (
    <ScoreInfoScreen
      onOpen={(link) => router.push(hrefForAreaLink(link))}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  )
}

export default ScoreInfoRoute
