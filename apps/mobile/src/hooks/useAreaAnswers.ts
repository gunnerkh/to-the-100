import { checkInDayFor, currentScoringConfig, latestPeriodicValue, latestWeightKg, type PillarId } from '@tothe100/core-scoring'
import { useMemo } from 'react'
import type { AreaAnswers, ExpiringAnswer } from '../areasToAdd'
import { daysBetween } from '../homeState'
import { hasSavedReadingFor, noSavedReadings } from '../savedReadings'
import { currentReviewWeekFor } from '../weeklyReview'
import { weeklyScoringSources } from '../weeklyReviewScore'
import { useOnboarding } from './useOnboarding'
import { useSavedReadings } from './useSavedReadings'
import { emptySnapshot, useOptionalWeeklyReview } from './useWeeklyReview'

const validDays: Record<ExpiringAnswer, number> = {
  purpose: currentScoringConfig.freshness.purposeDays,
  close_people: currentScoringConfig.freshness.closePeopleDays,
  groups: currentScoringConfig.freshness.groupsDays,
  weight: currentScoringConfig.freshness.weightDays,
  waist: currentScoringConfig.freshness.waistDays,
}

export type StoredAreaAnswers = AreaAnswers & {
  // False while the weekly answers or the readings are still being read: what they hold would look missing.
  isReady: boolean
  // The question of the current review week that fills in the area: strength days, or days with a real conversation.
  isWeekAnswered: (pillar: PillarId) => boolean
}

/** What is stored of the answers behind the areas, for Home, Areas to add and the area pages. */
export const useAreaAnswers = (): StoredAreaAnswers => {
  const { answers, services } = useOnboarding()
  const weekly = useOptionalWeeklyReview()
  const saved = useSavedReadings()
  const today = checkInDayFor(services.now())
  const { heightCm, weightKg } = answers.profile
  const { alcohol } = answers
  const { reviewDay } = answers.rhythm
  const data = weekly?.data ?? emptySnapshot
  const readings = saved?.readings ?? noSavedReadings
  const isReady = weekly?.status !== 'loading' && saved?.status !== 'loading'

  return useMemo(() => {
    const week = currentReviewWeekFor(today, reviewDay)
    const record = data.weeks.find(({ weekStart }) => weekStart === week.weekStart)
    const isStrengthAnswered = (record?.strengthDays ?? null) !== null
    const isSocialAnswered = (record?.socialDays ?? null) !== null
    const expiredOn: AreaAnswers['expiredOn'] = {}
    for (const type of Object.keys(validDays) as ExpiringAnswer[]) {
      const days = data.periodic.filter(({ answerType }) => answerType === type).map(({ answeredOn }) => answeredOn)
      const newest = days.sort().at(-1)
      if (newest !== undefined && daysBetween(newest, today) > validDays[type]) expiredOn[type] = newest
    }
    const { periodic } = weeklyScoringSources(data, today, heightCm)
    return {
      isReady,
      hasHeight: heightCm !== null,
      hasWeight: weightKg !== null || latestWeightKg(periodic, []) !== null,
      hasWaist: latestPeriodicValue(periodic, 'waist') !== null,
      alcohol,
      isStrengthAnswered,
      isReviewDay: week.reviewDay === today,
      hasSavedReading: hasSavedReadingFor(readings, today),
      isWeekAnswered: (pillar) => (pillar === 'fitness' ? isStrengthAnswered : pillar === 'familyFriends' && isSocialAnswered),
      expiredOn,
    }
  }, [alcohol, data, heightCm, isReady, readings, reviewDay, today, weightKg])
}
