import { useLocalSearchParams, useRouter } from 'expo-router'
import { PastWeekScreen } from '../../components'

// A past week (docs/design/home-and-pillars.md, Progress tab), pushed from the list on Progress. `day`: its review day.
const PastWeekRoute = () => {
  const router = useRouter()
  const { day } = useLocalSearchParams<{ day: string }>()
  return <PastWeekScreen day={day} onBack={() => (router.canGoBack() ? router.back() : router.replace('/progress'))} />
}

export default PastWeekRoute
