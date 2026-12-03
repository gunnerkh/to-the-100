import type { Href } from 'expo-router'

// Where the quit plan's screens lead (quit-plan 2.2, 2.3). Smoke-free area detail is the plan's home: a stop, the
// anniversary end and the link with no plan all land there.
export const smokeFreeAreaHref: Href = { pathname: '/area/[pillar]', params: { pillar: 'smokeFree' } }

type QuitRouter = {
  canGoBack: () => boolean
  back: () => void
  dismissTo: (href: Href) => void
  replace: (href: Href) => void
}

// To Smoke-free area detail: back to it when it is under this screen, otherwise in place of this screen.
export const closeToSmokeFree = (router: QuitRouter): void => {
  if (router.canGoBack()) router.dismissTo(smokeFreeAreaHref)
  else router.replace(smokeFreeAreaHref)
}

// Back to the screen the setup or the plan was opened from; with nothing under it, Home (2.3).
export const closeQuitScreen = (router: QuitRouter): void => {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}
