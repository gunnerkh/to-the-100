import { useLocalSearchParams, useRouter } from 'expo-router'
import { WhyMattersScreen } from '../../../components'
import { isPillarId } from '../../../consts'
import { useOpenAreaLink } from '../../../hooks'

const WhyMattersRoute = () => {
  const router = useRouter()
  const open = useOpenAreaLink()
  const { pillar } = useLocalSearchParams<{ pillar?: string }>()
  if (!isPillarId(pillar)) return null
  return (
    <WhyMattersScreen
      pillar={pillar}
      onOpen={open}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  )
}

export default WhyMattersRoute
