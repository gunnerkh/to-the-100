import type { Href } from 'expo-router'
import type { PillarId } from '@tothe100/core-scoring'

// Where the quit plan's screens lead (quit-plan 2.2, 2.3). Smoke-free area detail is the plan's home: a stop, the
// anniversary end and the link with no plan all land there.
const smokeFree: PillarId = 'smokeFree'
export const smokeFreeAreaHref: Href = { pathname: '/area/[pillar]', params: { pillar: smokeFree } }
const areaRoute = 'area/[pillar]/index'
const quitRoutesPrefix = 'quit-plan/'

type QuitRouter = {
  canGoBack: () => boolean
  back: () => void
  dismiss: (count: number) => void
  replace: (href: Href) => void
}

type OpenRoute = { name: string; params?: object }

const isSmokeFreeArea = ({ name, params }: OpenRoute): boolean =>
  name === areaRoute && params !== undefined && 'pillar' in params && params.pillar === smokeFree

// To Smoke-free area detail: back to it when it is under this screen, otherwise in place of the quit plan's screens
// (the date screen can have the plan under it, and Back must not lead to a plan that has ended). Not
// `dismissTo`: it compares only the route, so it would turn another area's page into Smoke-free (RF-207).
export const closeToSmokeFree = (router: QuitRouter, openRoutes: readonly OpenRoute[]): void => {
  const index = openRoutes.findLastIndex(isSmokeFreeArea)
  if (index !== -1) {
    router.dismiss(openRoutes.length - 1 - index)
    return
  }
  const lastOther = openRoutes.findLastIndex(({ name }) => !name.startsWith(quitRoutesPrefix))
  const quitScreensUnder = openRoutes.length - 1 - (lastOther + 1)
  if (quitScreensUnder > 0) router.dismiss(quitScreensUnder)
  router.replace(smokeFreeAreaHref)
}

// Back to the screen the setup or the plan was opened from; with nothing under it, Home (2.3).
export const closeQuitScreen = (router: QuitRouter): void => {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}
