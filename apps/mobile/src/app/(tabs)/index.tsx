import { useRouter } from 'expo-router'
import { hrefForAreaLink } from '../../areaRoutes'
import { HomeScreen, type HomeLink } from '../../components'
import { connectStepHref } from '../../connectStepReturn'
import { useConnectStepReturn } from '../../hooks'
import { scoreReasonHref } from '../../scoreReasonHref'

const HomeRoute = () => {
  const router = useRouter()
  const connectStepReturn = useConnectStepReturn()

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
    if (link.to === 'connectHealth') {
      router.push(connectStepHref)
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
    if (link.to === 'areasToAdd') {
      router.push('/add')
      return
    }
    if (link.to === 'addQuestion' || link.to === 'healthNumberEntry') {
      router.push(hrefForAreaLink(link))
      return
    }
    // "See why" (score display rules rows 7 and 8) and "See what changed" (row 6).
    if (link.to === 'whyScoreMoved' || link.to === 'whatChanged') {
      router.push(scoreReasonHref(link))
      return
    }
    // Only this link is left here; a new Home link that isn't handled above fails to compile.
    link satisfies { to: 'howScoreWorks' }
    router.push('/how-score-works')
  }

  return <HomeScreen onOpen={open} connectStepReturn={connectStepReturn} />
}

export default HomeRoute
