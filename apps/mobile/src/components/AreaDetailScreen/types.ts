import type { PillarId } from '@tothe100/core-scoring'

// Where area detail, Why this matters and How your score works lead (pillar-detail 2.1, 5, 8). The route decides
// the screen; links to screens that are not built yet open the "not built" stub.
export type AreaLink =
  | { to: 'checkIn' }
  | { to: 'connectedData' }
  | { to: 'areasToAdd'; pillar: PillarId }
  | { to: 'scoreConsent' }
  | { to: 'quitSetup' }
  | { to: 'quitPlan' }
  | { to: 'focusDetail' }
  | { to: 'needHelp' }
  | { to: 'area'; pillar: PillarId }
  | { to: 'why'; pillar: PillarId }
  | { to: 'howScoreWorks' }

export type OpenAreaLink = (link: AreaLink) => void
