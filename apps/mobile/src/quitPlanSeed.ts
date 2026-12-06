import { checkInDayFor } from '@tothe100/core-scoring'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import { addDays, dateOf } from './checkInAnswers'
import { emptyTobacco, type TobaccoAnswers, type TobaccoProduct } from './onboardingAnswers'

// Development-only test data for the quit-plan Maestro flows (Malik's quit-plan test plan, finding QF1;
// apps/e2e/src/quitPlanTestIds.ts):
//   tothe100://debug/seed-quit-plan?tobacco=vape&quitDate=YYYY-MM-DD&today=YYYY-MM-DD&slips=1,2&yes=3
//     the onboarding tobacco answer, score consent on, an active plan with that quit date, Smoke-free check-in answers
//     ("I slipped" on `slips`, "Yes" on `yes`, each a list of days before `today`), the dev clock moved to the
//     check-in day `today` keeping the time of day; then Home.
//   tothe100://debug/seed-quit-plan?today=YYYY-MM-DD
//     moves the dev clock only and keeps the data (the anniversary is then met on the next read of the plan).
// Gated like the seed link (debugSeed.ts: `__DEV__` and EXPO_PUBLIC_E2E_SEED=1); a release build never reads it.

export const quitPlanSeedTobaccoValues = ['vape', 'cigarettes', 'vapeAndCigarettes', 'heatedTobacco'] as const

export type QuitPlanSeedTobacco = (typeof quitPlanSeedTobaccoValues)[number]

// `heatedTobacco` is vape and heated tobacco: heated tobacco is tobacco, so smoker rules (ruling 1).
const seedProducts: Readonly<Record<QuitPlanSeedTobacco, TobaccoProduct[]>> = {
  vape: ['vape'],
  cigarettes: ['cigarettes'],
  vapeAndCigarettes: ['vape', 'cigarettes'],
  heatedTobacco: ['vape', 'heated'],
}

export type QuitPlanSeed =
  | { kind: 'clockOnly'; today: string }
  | { kind: 'plan'; tobacco: QuitPlanSeedTobacco; quitDate: string; today: string; slips: number[]; yes: number[] }

export type QuitPlanSeedParams = Partial<Record<'tobacco' | 'quitDate' | 'today' | 'slips' | 'yes', string | string[]>>

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const isDay = (value: unknown): value is string => typeof value === 'string' && dayPattern.test(value) && addDays(value, 0) === value

const isSeedTobacco = (value: unknown): value is QuitPlanSeedTobacco =>
  typeof value === 'string' && (quitPlanSeedTobaccoValues as readonly string[]).includes(value)

// "1,2,3" or "" as whole days before today; null for anything else.
const parseDayList = (value: unknown): number[] | null => {
  if (value === undefined || value === '') return []
  if (typeof value !== 'string' || !/^\d+(,\d+)*$/.test(value)) return null
  return value.split(',').map(Number)
}

/** The link's query values, unchecked, to a seed; null when they don't make one (the screen then shows an error). */
export const parseQuitPlanSeed = ({ tobacco, quitDate, today, slips, yes }: QuitPlanSeedParams): QuitPlanSeed | null => {
  if (!isDay(today)) return null
  if (tobacco === undefined && quitDate === undefined && slips === undefined && yes === undefined) return { kind: 'clockOnly', today }
  const slipDays = parseDayList(slips)
  const yesDays = parseDayList(yes)
  if (!isSeedTobacco(tobacco) || !isDay(quitDate) || !slipDays || !yesDays) return null
  if (slipDays.some((day) => yesDays.includes(day))) return null
  return { kind: 'plan', tobacco, quitDate, today, slips: slipDays, yes: yesDays }
}

/** The onboarding tobacco answer the seed writes: a current user of these products who wants a plan. */
export const seedTobaccoAnswers = (tobacco: QuitPlanSeedTobacco): TobaccoAnswers => ({
  ...emptyTobacco,
  status: 'yes',
  products: [...seedProducts[tobacco]],
  perDay: seedProducts[tobacco].includes('cigarettes') ? 10 : null,
  wantsQuitPlan: true,
  smokeAtHome: false,
})

export type QuitPlanSeedRecord = { day: string; answers: Pick<CheckInAnswers, 'smokeFree'> }

/** The Smoke-free check-in answers of a seed, oldest first. */
export const quitPlanSeedRecords = (seed: Extract<QuitPlanSeed, { kind: 'plan' }>): QuitPlanSeedRecord[] =>
  [
    ...seed.slips.map((daysAgo) => ({ day: addDays(seed.today, -daysAgo), answers: { smokeFree: false } })),
    ...seed.yes.map((daysAgo) => ({ day: addDays(seed.today, -daysAgo), answers: { smokeFree: true } })),
  ].sort((a, b) => a.day.localeCompare(b.day))

const daysFrom = (from: string, to: string): number => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000)

/**
 * The dev clock offset that makes the check-in day `today`, keeping the time of day (as the reviewDay seed): the same
 * wall-clock time that many calendar days away, so a daylight saving change in between does not move the check-in day.
 */
export const quitPlanSeedClockOffsetMs = (today: string, realNow: Date): number => {
  const target = new Date(realNow)
  target.setDate(target.getDate() + daysFrom(checkInDayFor(realNow), today))
  return target.getTime() - realNow.getTime()
}
