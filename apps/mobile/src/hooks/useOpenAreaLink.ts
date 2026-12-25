import { useNavigation, useRouter } from 'expo-router'
import { hrefForAreaLink } from '../areaRoutes'
import type { AreaLink } from '../components'

const scoreInfoRoute = 'how-score-works'

// Opens a link on area detail or its Why page. How your score works pops back when it is already under this screen, so
// going round doesn't grow the stack (pillar-detail 2.2). Only then: with no such screen below, `dismissTo` puts it in
// this screen's place, and Back would skip the area page (RF-206).
export const useOpenAreaLink = (): ((link: AreaLink) => void) => {
  const router = useRouter()
  const navigation = useNavigation()
  return (link) => {
    const href = hrefForAreaLink(link)
    const isScoreInfoBelow = navigation.getState()?.routes.some(({ name }) => name === scoreInfoRoute) ?? false
    if (link.to === 'howScoreWorks' && isScoreInfoBelow) router.dismissTo(href)
    else router.push(href)
  }
}
