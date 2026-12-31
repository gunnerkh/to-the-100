import type { Href } from 'expo-router'
import type { AreaLink } from './components'
import { connectStepHref } from './connectStepReturn'

// Where each area detail link goes (pillar-detail 2).
// TODO(Sulaman): these are hidden until their screens exist (RF-192). Bring each one back with its screen:
// - "See Plus", the weekly insight line and the Plus offer in `ai.limit.freeReached`: the paywall
// - the Family tab: Family (consts/tabs.ts)
export const hrefForAreaLink = (link: AreaLink): Href => {
  switch (link.to) {
    case 'checkIn':
      return '/check-in'
    case 'needHelp':
      return '/need-help'
    case 'addQuestion':
      return { pathname: '/add/[question]', params: { question: link.question } }
    case 'scoreConsent':
      return '/health-consent'
    case 'connectHealth':
      return connectStepHref
    case 'wheelchairQuestion':
      return '/profile/wheelchair'
    case 'tobaccoAnswer':
      return '/profile/tobacco'
    case 'connectedData':
      return '/connected-data'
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
    case 'pastReadings':
      return '/health-numbers'
    case 'pastReading':
      return { pathname: '/health-numbers/[id]', params: { id: link.id } }
    case 'healthNumberEntry':
      return link.number ? { pathname: '/health-numbers/add', params: { number: link.number } } : '/health-numbers/add'
  }
}
