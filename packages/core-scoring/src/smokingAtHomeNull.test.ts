/**
 * Dr. Fatima's ruling, 4 Dec 2026 (docs/compliance/smoking-at-home-null-ruling-2026-12-04.md, pointer in scoring
 * spec 6.3): a skipped "Does anyone smoke inside your home?" (`smoking_at_home` null) scores the same as "No".
 * No home deduction; Smoke-free status points unchanged; the home answer never makes Smoke-free unmeasured.
 *
 * The engine type is `boolean` and the app maps null to `false` before scoring (`=== true` in apps/mobile), so null
 * should never reach this package. These tests pin the ruling at the engine anyway, in case a future input builder
 * passes the stored value straight through: null must still mean "no deduction", never a deduction and never
 * "unmeasured". Storage, export, the area-detail home line and the home focus idea are apps/mobile cases
 * (Sulaman; cases SH1-SH6 in docs/qa/quit-plan-test-plan.md 4.8).
 */
import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import { scoringConfigV1 } from './consts/scoringConfig'
import {
  tobaccoInputForFinishedQuitPlan,
  tobaccoInputForQuitPlan,
  type QuitPlanBaseline,
  type QuitPlanInput,
} from './quitPlan'
import { baseInput, pillar } from './testing'
import type { ScoringInput } from './types'

type Tobacco = NonNullable<ScoringInput['tobacco']>

/** A stored null forced through the boolean type, as a careless input builder would pass it. */
const skipped = null as unknown as boolean

const smokeFree = (tobacco: Tobacco) => pillar(calculateScore({ ...baseInput, tobacco }), 'smokeFree')

describe('smoking_at_home null scores as "No" (ruling 4 Dec 2026, scoring spec 6.3)', () => {
  it.each<[string, Omit<Tobacco, 'smokingAtHome'>, number]>([
    ['never used tobacco', { status: 'never' }, 13],
    ['vape only', { status: 'vapeOnly' }, 3],
    ['current smoker', { status: 'current' }, 0],
    ['quit under 1 year ago', { status: 'formerSmoker', yearsSinceQuit: 0.5, smokingDaysLast7: 0 }, 6],
    ['quit 1-5 years ago', { status: 'formerSmoker', yearsSinceQuit: 2 }, 9],
    ['quit 5-15 years ago', { status: 'formerSmoker', yearsSinceQuit: 5 }, 11],
    ['quit 15+ years ago', { status: 'formerSmoker', yearsSinceQuit: 20 }, 13],
  ])('%s: null gives %d points, the same as "No"', (_label, status, expected) => {
    const withNull = smokeFree({ ...status, smokingAtHome: skipped })
    const withNo = smokeFree({ ...status, smokingAtHome: false })
    expect(withNull.earned).toBe(expected)
    expect(withNull).toEqual(withNo)
  })

  it('a never-smoker with null scores Smoke-free 13 and Great (the ruling\'s recommended test)', () => {
    const result = smokeFree({ status: 'never', smokingAtHome: skipped })
    expect(result.earned).toBe(scoringConfigV1.smokeFree.never)
    expect(result.earned).toBe(13)
    expect(result.level).toBe('great')
  })

  it('null never takes the home deduction that "Yes" takes', () => {
    const withNull = smokeFree({ status: 'formerSmoker', yearsSinceQuit: 5, smokingAtHome: skipped })
    const withYes = smokeFree({ status: 'formerSmoker', yearsSinceQuit: 5, smokingAtHome: true })
    expect((withNull.earned ?? 0) - (withYes.earned ?? 0)).toBe(scoringConfigV1.smokeFree.smokingAtHomePenalty)
  })

  it('null never makes Smoke-free unmeasured: the tobacco status alone decides that', () => {
    for (const status of ['never', 'vapeOnly', 'current', 'formerSmoker'] as const) {
      expect(smokeFree({ status, yearsSinceQuit: 3, smokingAtHome: skipped }).measured).toBe(true)
    }
    expect(pillar(calculateScore(baseInput), 'smokeFree').measured).toBe(false)
  })

  it('the whole score and focus are the same for null and "No"', () => {
    const tobacco: Tobacco = { status: 'formerSmoker', yearsSinceQuit: 3, smokingAtHome: false }
    const full: ScoringInput = { ...baseInput, activity: { stepDays: 7, avgDailySteps: 6000 }, tobacco }
    const withNull = calculateScore({ ...full, tobacco: { ...tobacco, smokingAtHome: skipped } })
    const withNo = calculateScore(full)
    expect(withNull.score).toBe(withNo.score)
    expect(withNull.pillars).toEqual(withNo.pillars)
  })
})

describe('smoking_at_home null through the quit-plan input builders', () => {
  const quitDate = '2026-12-02'
  const plan = (checkInDay: string, smokingAtHome: boolean, baseline?: QuitPlanBaseline): QuitPlanInput => ({
    quitDate,
    checkInDay,
    smokingAtHome,
    checkInDays: [],
    baseline,
  })
  const points = (tobacco: Tobacco) => smokeFree(tobacco).earned

  it.each<[string, string, QuitPlanBaseline]>([
    ['smoker, on the quit date', '2026-12-02', 'current'],
    ['smoker, day 2', '2026-12-03', 'current'],
    ['smoker, a year on', '2027-12-02', 'current'],
    ['vaper, before the quit date', '2026-12-01', 'vapeOnly'],
    ['vaper, day 2', '2026-12-03', 'vapeOnly'],
  ])('%s: null scores the same as "No"', (_label, checkInDay, baseline) => {
    const withNull = points(tobaccoInputForQuitPlan(plan(checkInDay, skipped, baseline)))
    const withNo = points(tobaccoInputForQuitPlan(plan(checkInDay, false, baseline)))
    expect(withNull).toBe(withNo)
  })

  it('a finished plan with null scores the same as "No" (6 in the first year)', () => {
    const withNull = tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: '2026-12-10', smokingAtHome: skipped })
    const withNo = tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: '2026-12-10', smokingAtHome: false })
    expect(points(withNull)).toBe(6)
    expect(points(withNull)).toBe(points(withNo))
  })
})
