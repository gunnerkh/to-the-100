import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { hrefForAreaLink } from '../../../areaRoutes'
import { AreaDetailScreen, type AreaLink } from '../../../components'
import { isPillarId } from '../../../consts'

// Area detail (pillar-detail 2.3): /area/<pillarId>. An unknown area opens How your score works instead.
const AreaRoute = () => {
  const router = useRouter()
  const { pillar } = useLocalSearchParams<{ pillar?: string }>()
  const known = isPillarId(pillar)

  useEffect(() => {
    if (!known) router.replace('/how-score-works')
  }, [known, router])

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'))
  const open = (link: AreaLink) => {
    // Stops loops: How your score works pops back when it is the screen under this one (2.2).
    if (link.to === 'howScoreWorks' && router.canGoBack()) {
      router.dismissTo('/how-score-works')
      return
    }
    router.push(hrefForAreaLink(link))
  }

  return known ? <AreaDetailScreen pillar={pillar} onOpen={open} onBack={back} /> : null
}

export default AreaRoute
