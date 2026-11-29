import { useRouter } from 'expo-router'
import { HomeScreen, type HomeLink } from '../../components'

const HomeRoute = () => {
  const router = useRouter()

  // Only the check-in is built. Every other Home link opens the "not built yet" stub with the link's name,
  // so taps work in development builds and Maestro can follow them.
  const open = (link: HomeLink) => {
    if (link.to === 'checkIn') {
      router.push('/check-in')
      return
    }
    router.push({ pathname: '/not-built', params: { target: link.to === 'area' ? `area.${link.pillar}` : link.to } })
  }

  return <HomeScreen onOpen={open} />
}

export default HomeRoute
