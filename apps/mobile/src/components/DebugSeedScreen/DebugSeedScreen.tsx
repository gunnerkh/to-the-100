import { checkInDayFor } from '@tothe100/core-scoring'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import type { CheckInStore } from '../../checkInStore'
import { spacing } from '../../consts'
import { checkInHistoryFor } from '../../checkInScore'
import {
  isSeedScenarioName,
  seedClockOffsetMs,
  seedOnboardingFinishFor,
  seedRecordsFor,
  seedReviewDayFor,
  seedScenarioOf,
  seedTrendRowFor,
} from '../../debugSeed'
import type { DevClock } from '../../devClock'
import { useCheckIn, useOnboarding, useThemeColors } from '../../hooks'
import type { OnboardingAnswers } from '../../onboardingAnswers'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugSeedScreenProps = {
  // The `scenario` query value of the link, unchecked.
  scenario: string | undefined
  openCheckInStore: () => Promise<CheckInStore>
  // Called once the records are stored and the check-in has reloaded them.
  onFinished: () => void
  // The dev clock behind `services.now()` (devClock.ts). Without it, a scenario that moves the clock (`reviewDay`)
  // fails and the others leave the clock alone.
  clock?: Pick<DevClock, 'realNow' | 'offsetMs' | 'setOffsetMs'>
  // Rewrites when onboarding finished (debugSeedServices.ts). Needed by the review scenarios (`reviewDay`,
  // `monthlyReviewDue`, `monthlyReviewDueHideWeight`) and the Home trend ones (`trendUp`, `trendDown`, `trendWaiting`,
  // `trendOldConfig`).
  moveOnboardingFinish?: (completedAt: string) => Promise<void>
}

type Phase = 'seeding' | 'error'

// Writes a seed scenario (debugSeed.ts) and hands back to Home. The route renders this only in a development build
// bundled with EXPO_PUBLIC_E2E_SEED=1. Needs a finished onboarding (the check-in is not loaded before that).
export const DebugSeedScreen = ({ scenario, openCheckInStore, onFinished, clock, moveOnboardingFinish }: DebugSeedScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const onboarding = useOnboarding()
  const checkIn = useCheckIn()
  const [phase, setPhase] = useState<Phase>('seeding')
  const hasStarted = useRef(false)
  const isReady = onboarding.status === 'ready'
  const { completed, update, recordHealthConsent, services, retry: reloadOnboarding } = onboarding
  const { retry } = checkIn
  // Health as the check-in read it, for today's score in the trend scenarios (null on a simulator without Health).
  const healthRef = useRef(checkIn.health)
  healthRef.current = checkIn.health

  useEffect(() => {
    if (!isReady || hasStarted.current) return
    hasStarted.current = true
    if (!completed || !isSeedScenarioName(scenario)) {
      setPhase('error')
      return
    }
    const chosen = seedScenarioOf(scenario)
    const review = chosen.reviewDay
    if ((review && (!clock || !moveOnboardingFinish)) || (chosen.trend && !moveOnboardingFinish)) {
      setPhase('error')
      return
    }
    const seed = async () => {
      // The clock first: every day below is counted from the app's (moved) today.
      const hadOffset = (clock?.offsetMs() ?? 0) !== 0
      if (clock) clock.setOffsetMs(seedClockOffsetMs(scenario, clock.realNow()))
      const now = services.now()
      const today = checkInDayFor(now)
      const reviewDay = seedReviewDayFor(scenario, today)
      // The answers as stored, kept for today's score in the trend scenarios.
      let seededAnswers = null as OnboardingAnswers | null
      update((answers) => {
        seededAnswers = {
          ...answers,
          ...chosen.onboarding,
          ...(reviewDay ? { rhythm: { ...answers.rhythm, reviewDay } } : {}),
        }
        return seededAnswers
      })
      // Queued after the answers above, so once it resolves both are stored.
      await recordHealthConsent(chosen.healthConsent)
      const finishedAt = seedOnboardingFinishFor(scenario, today)
      if (finishedAt && moveOnboardingFinish) await moveOnboardingFinish(finishedAt)
      const store = await openCheckInStore()
      for (const record of seedRecordsFor(scenario, today, now)) {
        await store.saveAnswers(record.day, record.answers)
        if (record.doneAt) await store.setDoneAt(record.day, record.doneAt)
      }
      // The Home trend scenarios: the review day's score row, written through the app's snapshot store after the
      // check-ins, so the reload below compares with it (the backfill leaves a day with a row alone).
      if (chosen.trend) {
        if (!store.scoreSnapshots || !seededAnswers) throw new Error('Trend seed could not run: no score snapshot store or no seeded answers')
        const row = seedTrendRowFor(scenario, today, {
          answers: seededAnswers,
          records: await store.loadDays(checkInHistoryFor(today)),
          country: services.region ?? '',
          health: healthRef.current,
          weekly: null,
          quitPlan: null,
          tobaccoRow: null,
        })
        if (row) await store.scoreSnapshots.save(row.day, row.result)
      }
      // Reload from the database, so Home shows exactly what is stored. A moved clock or onboarding day reloads
      // onboarding too. retry() reads the check-in day again from the moved clock, so the check-in loads for the new today
      // (before, it kept the real day until the app next came to the foreground).
      if (finishedAt || hadOffset || (clock?.offsetMs() ?? 0) !== 0) reloadOnboarding()
      retry()
      onFinished()
    }
    seed().catch(() => setPhase('error'))
  }, [
    isReady,
    completed,
    scenario,
    update,
    recordHealthConsent,
    services,
    openCheckInStore,
    retry,
    reloadOnboarding,
    onFinished,
    clock,
    moveOnboardingFinish,
  ])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.seed">
      {phase === 'error' ? (
        <StatusMessage text={t('checkIn.loadError')} testID="debug.seed.state.error" />
      ) : (
        <AppText testID="debug.seed.state.seeding">{t('common.loading')}</AppText>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
  },
})
