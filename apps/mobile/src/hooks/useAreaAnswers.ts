import { checkInDayFor, latestPeriodicValue, latestWeightKg, type PillarId } from '@tothe100/core-scoring'
import { useMemo } from 'react'
import { expiringAnswers, type AreaAnswers } from '../areasToAdd'
import { currentMeasure, measureListFor } from '../measureList'
import { hasLeftOutReadingFor, hasSavedReadingFor, noSavedReadings } from '../savedReadings'
import { expiredDayFor, setupAnswerInputs } from '../setupAnswers'
import { expiredTobaccoDayFor } from '../tobaccoAge'
import { currentReviewWeekFor } from '../weeklyReview'
import { weeklyScoringSources } from '../weeklyReviewScore'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'
import { useOptionalQuitPlan } from './useQuitPlan'
import { useReviewDays } from './useReviewDays'
import { useSavedReadings } from './useSavedReadings'
import { emptySnapshot, useOptionalWeeklyReview } from './useWeeklyReview'

// The areas that weekly review answers fill in.
const weeklyAnswerPillars: readonly PillarId[] = ['fitness', 'body', 'familyFriends', 'purpose']

export type StoredAreaAnswers = AreaAnswers & {
  // False while the weekly answers or the readings are still being read: what they hold would look missing.
  isReady: boolean
  // False after a failed first read too: whether a reading is saved isn't known, so Health numbers is never called not added.
  areReadingsKnown: boolean
  // True while what is saved for the area isn't known, also after a failed first read: the readings for Health numbers, the
  // weekly answers for the areas they fill in. Such an area is never called not added.
  isUnread: (pillar: PillarId) => boolean
  // A current blood sugar reading that is left out of the score. Not part of `hasSavedReading`.
  hasLeftOutReading: boolean
  // The question of the current review week that fills in the area: strength days, or days with a real conversation.
  isWeekAnswered: (pillar: PillarId) => boolean
  // The weight that counts, the one on Profile's row, is from the health app.
  isWeightFromHealthApp: boolean
}

/** What is stored of the answers behind the areas, for Home, Areas to add and the area pages. */
export const useAreaAnswers = (): StoredAreaAnswers => {
  const { answers, services } = useOnboarding()
  const { setupDay } = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const saved = useSavedReadings()
  const quitPlan = useOptionalQuitPlan()
  const tobaccoRow = quitPlan?.row ?? null
  const isTobaccoKnown = quitPlan === null || quitPlan.isRead
  const today = checkInDayFor(services.now())
  const { heightCm, weightKg, wheelchair } = answers.profile
  const { alcohol } = answers
  const { history } = useReviewDays()
  const data = weekly?.data ?? emptySnapshot
  const readings = saved?.readings ?? noSavedReadings
  const areReadingsKnown = saved === null || saved.isRead
  const areWeeklyAnswersRead = weekly?.status === 'ready'
  const areWeeklyAnswersKnown = weekly === null || areWeeklyAnswersRead
  const isReady = weekly?.status !== 'loading' && (areReadingsKnown || saved?.status !== 'loading')

  return useMemo(() => {
    const week = currentReviewWeekFor(today, history)
    const record = data.weeks.find(({ weekStart }) => weekStart === week.weekStart)
    const isStrengthAnswered = (record?.strengthDays ?? null) !== null
    const isSocialAnswered = (record?.socialDays ?? null) !== null
    const expiredOn: AreaAnswers['expiredOn'] = {}
    // Only once the weekly answers are read: a newer one may be among them.
    for (const type of areWeeklyAnswersRead ? expiringAnswers : []) {
      const day = expiredDayFor(answers, type, today, { periodic: data.periodic, healthWeights: data.healthWeights, setupDay })
      if (day !== null) expiredOn[type] = day
    }
    const tobaccoDay = isTobaccoKnown ? expiredTobaccoDayFor({ answers, tobaccoRow, setupDay }, today) : null
    if (tobaccoDay !== null) expiredOn.tobacco = tobaccoDay
    // As the score counts them: the weight from setup too, for as long as it is valid.
    const sources = weeklyScoringSources(data, today, heightCm)
    const periodic = [...sources.periodic, ...setupAnswerInputs(answers, setupDay, today)]
    const weights = measureListFor('weight', { periodic: data.periodic, setupWeightKg: weightKg, setupDay, healthWeights: data.healthWeights })
    return {
      isReady,
      areReadingsKnown,
      isUnread: (pillar) => (pillar === 'healthNumbers' ? !areReadingsKnown : !areWeeklyAnswersKnown && weeklyAnswerPillars.includes(pillar)),
      hasHeight: heightCm !== null,
      hasWeight: latestWeightKg(periodic, sources.healthWeights ?? []) !== null,
      hasWaist: latestPeriodicValue(periodic, 'waist') !== null,
      alcohol,
      wheelchair,
      isStrengthAnswered,
      isReviewDay: week.reviewDay === today,
      hasSavedReading: hasSavedReadingFor(readings, today),
      hasLeftOutReading: hasLeftOutReadingFor(readings, today),
      isWeekAnswered: (pillar) => (pillar === 'fitness' ? isStrengthAnswered : pillar === 'familyFriends' && isSocialAnswered),
      isWeightFromHealthApp: currentMeasure('weight', weights, setupDay, today)?.isFromHealthApp ?? false,
      expiredOn,
    }
  }, [alcohol, answers, areReadingsKnown, areWeeklyAnswersKnown, areWeeklyAnswersRead, data, heightCm, history, isReady, isTobaccoKnown, readings, setupDay, tobaccoRow, today, weightKg, wheelchair])
}
