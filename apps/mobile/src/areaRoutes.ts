import type { Href } from 'expo-router'
import type { AreaLink } from './components'
import { connectStepHref } from './connectStepReturn'
import { notBuiltHref } from './notBuiltTarget'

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
    case 'connectHealth':
      return connectStepHref
    case 'area':
      return { pathname: '/area/[pillar]', params: { pillar: link.pillar } }
    case 'why':
      return { pathname: '/area/[pillar]/why', params: { pillar: link.pillar } }
    case 'howScoreWorks':
      return '/how-score-works'
    case 'quitSetup':
      return '/quit-plan/date'
    case 'quitPlan':
      return '/quit-plan'
    case 'focusDetail':
      return '/focus'
    case 'healthNumberEntry':
      return link.number ? { pathname: '/health-numbers/add', params: { number: link.number } } : '/health-numbers/add'
    case 'areasToAdd':
    case 'connectedData':
      return notBuiltHref(link.to)
  }
}
