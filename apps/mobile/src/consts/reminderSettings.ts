import { quietHours } from '@tothe100/platform-notifications'
import { minutesPerDay, toMinutes } from '../clockTimes'
import { checkInTimeStepMinutes } from './onboarding'

// Me → Notifications (NT7). Same steps as the check-in time in setup. A check-in time can be inside quiet hours; the
// weekly review's can't (NT3), so its last step is the last one before they start.
export const checkInTimeRange = { min: 0, max: minutesPerDay - checkInTimeStepMinutes } as const

export const reviewTimeRange = {
  min: toMinutes(quietHours.end),
  max: toMinutes(quietHours.start) - checkInTimeStepMinutes,
} as const
