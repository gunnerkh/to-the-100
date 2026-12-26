import { checkInDayFor, closePeopleValueFor, latestWeightKg, type ClosePeopleAnswer } from '@tothe100/core-scoring'
import { useCallback, useMemo } from 'react'
import { areasToAdd, suggestedItem, withItemPutOff, type AreaItem, type AreaItemId, type AreasToAddGroups } from '../areasToAdd'
import type { MeasureKind } from '../consts'
import { daysBetween } from '../homeState'
import { checkMeasure, type LastWeight } from '../measureCheck'
import type { AlcoholAnswer, TobaccoAnswers } from '../onboardingAnswers'
import { currentReviewWeekFor, purposeAnswer } from '../weeklyReview'
import { weeklyScoringSources } from '../weeklyReviewScore'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'
import { useQuitPlan } from './useQuitPlan'
import { useWeeklyReview } from './useWeeklyReview'

// `ask`: "Is this right?", then again with `isConfirmed`. Nothing is saved for `ask`, `refused` and `failed`.
export type SaveMeasureResult = 'saved' | 'ask' | 'refused' | 'failed'

export type SaveMeasureOptions = {
  // "Yes, save it".
  isConfirmed?: boolean
  // The health erase count from when the field opened: a number typed before an erase is dropped (RF-168).
  typedAtEraseCount?: number
}

// Each resolves true once the answer is on the phone (the score then follows, and sync sends it), and false when nothing
// was saved, so the screen stays open.
export type SaveAreaAnswer = {
  strengthDays: (days: number) => Promise<boolean>
  closePeople: (answer: ClosePeopleAnswer) => Promise<boolean>
  groups: (isInGroup: boolean) => Promise<boolean>
  purpose: (statements: readonly [number, number]) => Promise<boolean>
  alcohol: (answer: AlcoholAnswer) => Promise<boolean>
  tobacco: (tobacco: TobaccoAnswers) => Promise<boolean>
  // In kg or cm.
  measure: (kind: MeasureKind, typed: number, options?: SaveMeasureOptions) => Promise<SaveMeasureResult>
}

export type AreasToAdd = {
  // Null while there is no score to read them from. `items` holds the ones put off too: the list screen and the count.
  groups: AreasToAddGroups | null
  // Home's card; null hides it.
  suggestion: AreaItem | null
  putOff: (id: AreaItemId) => void
  save: SaveAreaAnswer
}

// Areas to add (home-and-pillars, "Areas to add: build spec"): what is missing, "Not now", and saving one answer in the
// same place as setup and the weekly review do.
export const useAreasToAdd = (): AreasToAdd => {
  const { answers, completedAt, saveAnswer, saveHeight, services } = useOnboarding()
  const { score } = useCheckIn()
  const { status: weeklyStatus, data, answerWeek, savePeriodic, updateState } = useWeeklyReview()
  const { saveFirstAnswer } = useQuitPlan()
  const today = checkInDayFor(services.now())
  const { mainFocus } = answers
  const { heightCm, weightKg, hideWeight } = answers.profile
  const { reviewDay } = answers.rhythm
  const isAlcoholAnswered = answers.alcohol !== null
  const { weekStart } = currentReviewWeekFor(today, reviewDay)
  const isStrengthAnswered = data.weeks.some((week) => week.weekStart === weekStart && week.strengthDays !== null)
  const hasWeight = useMemo(
    () => weightKg !== null || latestWeightKg(weeklyScoringSources(data, today, heightCm).periodic, []) !== null,
    [data, heightCm, today, weightKg],
  )
  // The weekly answers are part of the score: before they are read, everything they hold would look missing.
  const result = score.status === 'ready' && weeklyStatus === 'ready' ? score.result : null

  const groups = useMemo(
    () => (result ? areasToAdd({ result, mainFocus, hasHeight: heightCm !== null, hasWeight, isAlcoholAnswered, isStrengthAnswered }) : null),
    [result, mainFocus, heightCm, hasWeight, isAlcoholAnswered, isStrengthAnswered],
  )
  const suggestion = groups ? suggestedItem(groups.items, { putOff: data.state.areasPutOff, today, hideWeight }) : null

  // Read at the tap: the screen may have stayed open past 04:00.
  const todayNow = useCallback(() => checkInDayFor(services.now()), [services])

  const putOff = useCallback((id: AreaItemId) => updateState((state) => withItemPutOff(state, id, todayNow())), [todayNow, updateState])

  const { periodic } = data
  const lastWeight = useCallback(
    (day: string): LastWeight | null => {
      const typed = periodic
        .filter((entry) => entry.answerType === 'weight')
        .sort((a, b) => b.answeredOn.localeCompare(a.answeredOn))[0]
      if (typed) return { value: typed.value, ageDays: daysBetween(typed.answeredOn, day) }
      if (weightKg === null || completedAt === null) return null
      return { value: weightKg, ageDays: daysBetween(checkInDayFor(new Date(completedAt)), day) }
    },
    [completedAt, periodic, weightKg],
  )

  const saveMeasure = useCallback(
    async (kind: MeasureKind, typed: number, { isConfirmed = false, typedAtEraseCount }: SaveMeasureOptions = {}): Promise<SaveMeasureResult> => {
      const day = todayNow()
      const { value, outcome } = checkMeasure(kind, typed, lastWeight(day))
      if (outcome === 'refused' || (outcome === 'ask' && !isConfirmed)) return outcome
      const isSaved =
        kind === 'height' ? await saveHeight(value) : await savePeriodic({ answerType: kind, answeredOn: day, value, itemAnswers: null }, typedAtEraseCount)
      return isSaved ? 'saved' : 'failed'
    },
    [lastWeight, saveHeight, savePeriodic, todayNow],
  )

  const save = useMemo<SaveAreaAnswer>(
    () => ({
      strengthDays: (days) => answerWeek(currentReviewWeekFor(todayNow(), reviewDay).weekStart, { strengthDays: days }),
      closePeople: (answer) => savePeriodic({ answerType: 'close_people', answeredOn: todayNow(), value: closePeopleValueFor(answer), itemAnswers: null }),
      groups: (isInGroup) => savePeriodic({ answerType: 'groups', answeredOn: todayNow(), value: isInGroup ? 1 : 0, itemAnswers: null }),
      purpose: (statements) => savePeriodic(purposeAnswer(statements, todayNow())),
      alcohol: (alcohol) => saveAnswer((current) => ({ ...current, alcohol })),
      tobacco: saveFirstAnswer,
      measure: saveMeasure,
    }),
    [answerWeek, reviewDay, saveAnswer, saveFirstAnswer, saveMeasure, savePeriodic, todayNow],
  )

  return { groups, suggestion, putOff, save }
}
