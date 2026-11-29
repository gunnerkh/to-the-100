import { useRouter } from 'expo-router'
import { HomeScreen } from '../../components'

const HomeRoute = () => {
  const router = useRouter()
  return <HomeScreen onOpenCheckIn={() => router.push('/check-in')} />
}

export default HomeRoute
