import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { AreaDetailScreen } from '../../../components'
import { isPillarId } from '../../../consts'
import { useConnectStepReturn, useOpenAreaLink } from '../../../hooks'
import { openAppPastReadingsStore } from '../../../onboardingServices'

// Area detail (pillar-detail 2.3): /area/<pillarId>. An unknown area opens How your score works instead.
const AreaRoute = () => {
  const router = useRouter()
  const open = useOpenAreaLink()
  const connectStepReturn = useConnectStepReturn()
  const { pillar } = useLocalSearchParams<{ pillar?: string }>()
  const known = isPillarId(pillar)

  useEffect(() => {
    if (!known) router.replace('/how-score-works')
  }, [known, router])

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'))

  return known ? <AreaDetailScreen pillar={pillar} onOpen={open} onBack={back} connectStepReturn={connectStepReturn} openReadingsStore={openAppPastReadingsStore} /> : null
}

export default AreaRoute
