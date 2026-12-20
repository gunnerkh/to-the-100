import type { TranslationKey } from '@tothe100/core-i18n'
import type { PillarId } from '@tothe100/core-scoring'

// Home with a score (docs/design/home-and-pillars.md, "Home with a score: build spec"; score display rules H1-H17).

// Greeting by local time (build spec 2): morning 05:00-11:59, afternoon 12:00-17:59, evening 18:00-04:59.
export const greetingHours = { morningFrom: 5, afternoonFrom: 12, eveningFrom: 18 } as const

// H12: "Welcome back" after 3 or more days away.
export const welcomeBackAfterDays = 3

// H10: no step data for 4 or more days shows "No step data · Check settings".
export const noStepDataAfterDays = 4

// H8 and score display open point 1: the weekly review runs from onboarding day 3.
export const firstReviewOnboardingDay = 3

// Fallback target when an action is not in the focus library; each idea's own `targetDays` wins. Counted days come
// from focus days (focus-detail.md, architecture 5.3.6), not from this number.
export const focusTargetDays = 5

// Build spec 4.2: the two Today buttons sit side by side unless the card is narrower than 288 pt.
export const sideBySideMinWidth = 288
export const todayButtonMinWidth = 140

// Build spec 3.1: the ring at default text and at 150% and up. The number stops growing at 48 pt.
// `smallSize` is the building ring's "of 11" inside the ring. "out of 100" is never inside the ring: below 150% it sits
// `outOf100Gap` under the ring ("out of 100" placement, 20 Dec), at 150% and up beside it.
export const scoreRing = {
  default: { size: 88, stroke: 8, numberSize: 34, buildingSize: 27, smallSize: 13, outOf100Gap: 4 },
  large: { size: 112, stroke: 8, numberSize: 44, buildingSize: 34, smallSize: 15 },
  largestNumberSize: 48,
  // 11 equal segments with 2 pt gaps (H3).
  segmentGap: 2,
  // The ring is drawn from short straight pieces; one piece covers at most this many degrees.
  pieceDegrees: 3.6,
} as const

export type AreaGroupId = 'physical' | 'dailyHabits' | 'mindPeople'

export type AreaGroup = { id: AreaGroupId; titleKey: TranslationKey; pillars: readonly PillarId[] }

// Build spec 6: fixed order, never re-sorted by level. Health numbers has its own row card under these.
export const areaGroups: readonly AreaGroup[] = [
  { id: 'physical', titleKey: 'home.areas.group.physical', pillars: ['activity', 'fitness', 'sleep', 'body'] },
  { id: 'dailyHabits', titleKey: 'home.areas.group.dailyHabits', pillars: ['food', 'smokeFree', 'alcohol'] },
  { id: 'mindPeople', titleKey: 'home.areas.group.mindPeople', pillars: ['mood', 'familyFriends', 'purpose'] },
]
