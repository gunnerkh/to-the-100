import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { ExtraType } from './checkInAnswers'
import { extraOptions } from './consts'

export type ExtraBadge = { extra: ExtraType; days: number }

/**
 * The badges for some check-in days (home-and-pillars.md, "Extras: badges and the setting"): each ticked Extra with its
 * number of days, in the check-in's order. An Extra without a tick isn't in it, and nothing says so. Never a part of the score.
 */
export const extraBadgesFor = (days: readonly (Pick<CheckInAnswers, 'extras'> | null)[]): ExtraBadge[] =>
  extraOptions
    .map(({ value }) => ({ extra: value, days: days.filter((day) => day?.extras?.includes(value)).length }))
    .filter((badge) => badge.days > 0)
