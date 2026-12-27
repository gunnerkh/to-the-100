import type { TobaccoRowStatus } from '@tothe100/platform-storage'

// The status of the tobacco row (profile 7.1). A running plan has no day here.
export const tobaccoLabelKeys = {
  never: 'onboarding.tobacco.never',
  former: 'onboarding.tobacco.usedTo',
  current: 'common.yes',
  quitting: 'home.areas.quitPlan',
} as const satisfies Record<TobaccoRowStatus, string>
