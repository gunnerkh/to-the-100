import type { PillarId } from '@tothe100/core-scoring'

// Where Home's taps go (build spec 3.3, 4.1, 5, 6). The check-in and Snap or say are built; the route decides the rest.
export type HomeLink =
  | { to: 'checkIn' }
  | { to: 'snapOrSay' }
  | { to: 'howScoreWorks' }
  | { to: 'whatChanged' }
  | { to: 'whyScoreMoved' }
  | { to: 'areasToAdd' }
  | { to: 'scoreConsent' }
  | { to: 'weeklyReview' }
  | { to: 'connectedData' }
  | { to: 'focusDetail' }
  | { to: 'focusPicker' }
  | { to: 'area'; pillar: PillarId }

export type OpenHomeLink = (link: HomeLink) => void
