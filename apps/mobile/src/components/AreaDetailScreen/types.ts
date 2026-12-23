import type { PillarId } from '@tothe100/core-scoring'
import type { FocusRef } from '../../accessibilityFocus'
import type { HealthNumberId } from '../../areaDetail'

// Where area detail, Why this matters and How your score works lead (pillar-detail 2.1, 5, 8). The route decides
// the screen; links to screens that are not built yet open the "not built" stub.
export type AreaLink =
  | { to: 'checkIn' }
  | { to: 'connectedData' }
  // While this phone isn't connected to Apple Health or Health Connect (permissions 7.1).
  | { to: 'connectHealth' }
  | { to: 'areasToAdd'; pillar: PillarId }
  // Health numbers entry (health-numbers 3): straight to that number's number pad; null opens the chooser.
  | { to: 'healthNumberEntry'; number: HealthNumberId | null }
  | { to: 'scoreConsent' }
  | { to: 'quitSetup' }
  | { to: 'quitPlan' }
  | { to: 'focusDetail' }
  | { to: 'needHelp' }
  | { to: 'area'; pillar: PillarId }
  | { to: 'why'; pillar: PillarId }
  | { to: 'howScoreWorks' }

export type OpenAreaLink = (link: AreaLink) => void

// With the link that was tapped, so focus can go back to it.
export type OpenConnectStep = (link: FocusRef) => void
