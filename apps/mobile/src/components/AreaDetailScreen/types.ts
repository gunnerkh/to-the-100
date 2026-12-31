import type { PillarId } from '@tothe100/core-scoring'
import type { FocusRef } from '../../accessibilityFocus'
import type { HealthNumberId } from '../../areaDetail'
import type { EntryQuestion } from '../../areasToAdd'

// Where area detail, Why this matters and How your score works lead (pillar-detail 2.1, 5, 8). The route decides
// the screen.
export type AreaLink =
  | { to: 'checkIn' }
  // While this phone isn't connected to Apple Health or Health Connect (permissions 7.1).
  | { to: 'connectHealth' }
  // "Check settings", while it is.
  | { to: 'connectedData' }
  // Health numbers entry (health-numbers 3): straight to that number's number pad; null opens the chooser.
  | { to: 'healthNumberEntry'; number: HealthNumberId | null }
  // Every saved reading (health-numbers 6).
  | { to: 'pastReadings' }
  // One of them, by its record ID: a blood pressure from the health app (health-numbers 7.1).
  | { to: 'pastReading'; id: string }
  // One question of Areas to add; the page of the list is only opened from Home.
  | { to: 'addQuestion'; question: EntryQuestion }
  // The Profile question whose answer Activity depends on (4.4).
  | { to: 'wheelchairQuestion' }
  // The tobacco answer in Profile, to change it.
  | { to: 'tobaccoAnswer' }
  | { to: 'scoreConsent' }
  | { to: 'quitSetup' }
  | { to: 'quitPlan' }
  | { to: 'focusDetail' }
  | { to: 'needHelp' }
  | { to: 'area'; pillar: PillarId }
  | { to: 'why'; pillar: PillarId }
  | { to: 'howScoreWorks' }

export type OpenAreaLink = (link: AreaLink) => void

// The Connect step or Connected data, with the link that was tapped, so focus can go back to it.
export type OpenHealthScreen = (to: 'connectHealth' | 'connectedData', link: FocusRef) => void
