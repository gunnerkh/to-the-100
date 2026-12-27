import type { PillarId } from '@tothe100/core-scoring'
import type { ItemLink } from '../../areasToAdd'

// "See why" (score display rules rows 7 and 8): Why your score moved, or How your score works at What changed this week.
export type ScoreReasonLink = { to: 'whyScoreMoved' } | { to: 'whatChanged' }

// Where Home's taps go (build spec 3.3, 4.1, 5, 6). The check-in and Snap or say are built; the route decides the rest.
export type HomeLink =
  | { to: 'checkIn' }
  | { to: 'snapOrSay' }
  | { to: 'howScoreWorks' }
  | ScoreReasonLink
  | { to: 'scoreConsent' }
  | { to: 'weeklyReview' }
  | { to: 'focusDetail' }
  | { to: 'focusPicker' }
  | { to: 'area'; pillar: PillarId }
  // Areas to add: the list, and the item of Home's card. `connectHealth` is "Connect Apple Health" or "Connect to Health
  // Connect" too, while this phone isn't connected (permissions 7.1); `connectedData` is "Check settings" while it is.
  | { to: 'areasToAdd' }
  | ItemLink

export type OpenHomeLink = (link: HomeLink) => void
