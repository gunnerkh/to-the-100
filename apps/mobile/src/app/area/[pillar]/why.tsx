import { useLocalSearchParams, useRouter } from 'expo-router'
import { hrefForAreaLink } from '../../../areaRoutes'
import { WhyMattersScreen } from '../../../components'
import { isPillarId } from '../../../consts'

const WhyMattersRoute = () => {
  const router = useRouter()
  const { pillar } = useLocalSearchParams<{ pillar?: string }>()
  if (!isPillarId(pillar)) return null
  return (
    <WhyMattersScreen
      pillar={pillar}
      onOpen={(link) => router.push(hrefForAreaLink(link))}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  )
}

export default WhyMattersRoute
