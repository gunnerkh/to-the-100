import { checkInDayFor, closePeopleValueFor, type ClosePeopleAnswer } from '@tothe100/core-scoring'
import { useCallback, useMemo } from 'react'
import { areasToAdd, suggestedItem, withItemPutOff, type AreaItem, type AreaItemId, type AreasToAddGroups } from '../areasToAdd'
import type { MeasureKind } from '../consts'
import { checkMeasure, lastWeightFor } from '../measureCheck'
import type { AlcoholAnswer, DrinkingAnswer, DrinkingQuestion, TobaccoAnswers } from '../onboardingAnswers'
import { canCalculateScore, setAlcohol, setDrinking } from '../onboardingFlow'
import { purposeAnswer } from '../weeklyReview'
import { useAreaAnswers, type StoredAreaAnswers } from './useAreaAnswers'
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
// False when it wasn't stored. A periodic answer (close people, groups, purpose, weight, waist) and tobacco reject when the
// health agreement refused them (`healthSaveRefusalOf`).
export type SaveAreaAnswer = {
  // For the review week the question was shown for, also when that week has ended since.
  strengthDays: (weekStart: string, days: number, typedAtEraseCount?: number) => Promise<boolean>
  closePeople: (answer: ClosePeopleAnswer) => Promise<boolean>
  groups: (isInGroup: boolean) => Promise<boolean>
  purpose: (statements: readonly [number, number]) => Promise<boolean>
  alcohol: (answer: AlcoholAnswer) => Promise<boolean>
  // One of our three alcohol questions; null clears it.
  drinking: (question: DrinkingQuestion, answer: DrinkingAnswer | null) => Promise<boolean>
  tobacco: (tobacco: TobaccoAnswers) => Promise<boolean>
  // In kg or cm.
  measure: (kind: MeasureKind, typed: number, options?: SaveMeasureOptions) => Promise<SaveMeasureResult>
}

export type AreasToAdd = {
  // Null while there is no score to read them from. `items` holds the ones put off too: the list screen and the count.
  groups: AreasToAddGroups | null
  // Home's card; null hides it.
  suggestion: AreaItem | null
  // What the lines of the items and of the areas filling in are worked out from.
  areaAnswers: StoredAreaAnswers
  putOff: (id: AreaItemId) => void
  save: SaveAreaAnswer
}

// Areas to add (home-and-pillars, "Areas to add: build spec"): what is missing, "Not now", and saving one answer in the
// same place as setup and the weekly review do.
export const useAreasToAdd = (): AreasToAdd => {
  const { answers, completedAt, healthConsent, healthLink, saveAnswer, editProfile, services } = useOnboarding()
  const { score } = useCheckIn()
  const { status: weeklyStatus, data, answerWeek, eraseCountNow, savePeriodic, updateState } = useWeeklyReview()
  const { saveFirstAnswer } = useQuitPlan()
  const today = checkInDayFor(services.now())
  const { mainFocus } = answers
  const { weightKg, hideWeight } = answers.profile
  const areaAnswers = useAreaAnswers()
  // Before the weekly answers and the readings are read, also after a failed read, what they hold would look missing.
  const result = score.status === 'ready' && weeklyStatus === 'ready' && areaAnswers.isReady && areaAnswers.areReadingsKnown ? score.result : null

  const groups = useMemo(
    () => (result ? areasToAdd({ ...areaAnswers, result, mainFocus, healthLink }) : null),
    [result, mainFocus, areaAnswers, healthLink],
  )
  const suggestion = groups ? suggestedItem(groups.items, { putOff: data.state.areasPutOff, today, hideWeight }) : null

  // Read at the tap: the screen may have stayed open past 04:00.
  const todayNow = useCallback(() => checkInDayFor(services.now()), [services])

  const putOff = useCallback((id: AreaItemId) => updateState((state) => withItemPutOff(state, id, todayNow())), [todayNow, updateState])

  const { periodic, healthWeights } = data
  const isHealthOn = canCalculateScore(healthConsent)
  const saveMeasure = useCallback(
    async (kind: MeasureKind, typed: number, { isConfirmed = false, typedAtEraseCount }: SaveMeasureOptions = {}): Promise<SaveMeasureResult> => {
      const day = todayNow()
      const { value, outcome } = checkMeasure(kind, typed, lastWeightFor(day, { periodic, setupWeightKg: weightKg, completedAt, healthWeights, isHealthOn }))
      if (outcome === 'refused' || (outcome === 'ask' && !isConfirmed)) return outcome
      const isSaved =
        kind === 'height' ? await editProfile({ heightCm: value }) : await savePeriodic({ answerType: kind, answeredOn: day, value, itemAnswers: null }, typedAtEraseCount)
      return isSaved ? 'saved' : 'failed'
    },
    [completedAt, periodic, healthWeights, isHealthOn, editProfile, savePeriodic, todayNow, weightKg],
  )

  const save = useMemo<SaveAreaAnswer>(
    () => ({
      strengthDays: async (weekStart, days, typedAtEraseCount) => {
        const isDone = await answerWeek(weekStart, { strengthDays: days }, typedAtEraseCount)
        // `answerWeek` is true for an answer dropped after a health erase too; here the screen must stay open and say so.
        return isDone && (typedAtEraseCount === undefined || typedAtEraseCount === eraseCountNow())
      },
      closePeople: (answer) => savePeriodic({ answerType: 'close_people', answeredOn: todayNow(), value: closePeopleValueFor(answer), itemAnswers: null }),
      groups: (isInGroup) => savePeriodic({ answerType: 'groups', answeredOn: todayNow(), value: isInGroup ? 1 : 0, itemAnswers: null }),
      purpose: (statements) => savePeriodic(purposeAnswer(statements, todayNow())),
      alcohol: (alcohol) => saveAnswer((current) => setAlcohol(current, alcohol)),
      drinking: (question, answer) => saveAnswer((current) => setDrinking(current, question, answer)),
      tobacco: saveFirstAnswer,
      measure: saveMeasure,
    }),
    [answerWeek, eraseCountNow, saveAnswer, saveFirstAnswer, saveMeasure, savePeriodic, todayNow],
  )

  return { groups, suggestion, areaAnswers, putOff, save }
}
