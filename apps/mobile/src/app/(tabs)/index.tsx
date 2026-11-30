import { useRouter } from 'expo-router'
import { HomeScreen, type HomeLink } from '../../components'

const HomeRoute = () => {
  const router = useRouter()

  // The check-in and Snap or say are built. Every other Home link opens the "not built yet" stub with the link's
  // name, so taps work in development builds and Maestro can follow them.
  const open = (link: HomeLink) => {
    if (link.to === 'checkIn') {
      router.push('/check-in')
      return
    }
    if (link.to === 'snapOrSay') {
      router.push('/snap')
      return
    }
    if (link.to === 'weeklyReview') {
      router.push('/weekly-review')
      return
    }
    if (link.to === 'focusPicker') {
      router.push('/focus-picker')
      return
    }
    router.push({ pathname: '/not-built', params: { target: link.to === 'area' ? `area.${link.pillar}` : link.to } })
  }

  return <HomeScreen onOpen={open} />
}

export default HomeRoute
