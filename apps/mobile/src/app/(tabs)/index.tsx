import { useRouter } from 'expo-router'
import { HomeScreen, type HomeLink } from '../../components'
import { notBuiltHref } from '../../notBuiltTarget'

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
    // Decision 55: "Turn it on" on the score-off card opens the health-data consent.
    if (link.to === 'scoreConsent') {
      router.push('/health-consent')
      return
    }
    if (link.to === 'focusPicker') {
      router.push('/focus-picker')
      return
    }
    // Focus detail (focus-detail 3): nothing is marked by the tap on the card.
    if (link.to === 'focusDetail') {
      router.push('/focus')
      return
    }
    // Area detail and How your score works (pillar-detail 2.1). "See what changed" opens it scrolled to What changed (14.4).
    if (link.to === 'area') {
      router.push({ pathname: '/area/[pillar]', params: { pillar: link.pillar } })
      return
    }
    // "See why" (score display rules rows 7 and 8): a fall with no area added or paused opens Why your score moved; row 8
    // sends `whatChanged` instead (ScoreCard).
    if (link.to === 'whyScoreMoved') {
      router.push('/why-score-moved')
      return
    }
    if (link.to === 'howScoreWorks' || link.to === 'whatChanged') {
      router.push(link.to === 'whatChanged' ? { pathname: '/how-score-works', params: { section: 'whatChanged' } } : '/how-score-works')
      return
    }
    // Only the not-built links are left here; a new Home link that isn't one of them fails to compile.
    router.push(notBuiltHref(link.to))
  }

  return <HomeScreen onOpen={open} />
}

export default HomeRoute
