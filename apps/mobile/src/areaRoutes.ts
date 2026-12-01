import type { Href } from 'expo-router'
import type { AreaLink } from './components'

// Where each area detail link goes (pillar-detail 2). Screens that are not built yet open the "not built" stub with
// the link's name, so taps work in development builds and Maestro can follow them.
export const hrefForAreaLink = (link: AreaLink): Href => {
  switch (link.to) {
    case 'checkIn':
      return '/check-in'
    case 'needHelp':
      return '/need-help'
    case 'scoreConsent':
      return '/health-consent'
    case 'area':
      return { pathname: '/area/[pillar]', params: { pillar: link.pillar } }
    case 'why':
      return { pathname: '/area/[pillar]/why', params: { pillar: link.pillar } }
    case 'howScoreWorks':
      return '/how-score-works'
    case 'areasToAdd':
    case 'connectedData':
    case 'quitPlan':
    case 'focusDetail':
      return { pathname: '/not-built', params: { target: link.to } }
  }
}
