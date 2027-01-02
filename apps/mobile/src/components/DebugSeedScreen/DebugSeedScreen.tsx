import { checkInDayFor } from '@tothe100/core-scoring'
import { describeStorageFailure, type HealthWeight } from '@tothe100/platform-storage'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import type { CheckInStore } from '../../checkInStore'
import { spacing } from '../../consts'
import { checkInHistoryFor } from '../../checkInScore'
import {
  checkWaitingReviewDay,
  isOtherTobaccoRow,
  isSeedScenarioName,
  seedClockOffsetMs,
  seedHealthWeightsFor,
  seedLastWeekFor,
  seedOnboardingFinishFor,
  seedPastWeeksFor,
  seedReadingsFor,
  seedRecordsFor,
  seedReviewDayFor,
  seedScenarioOf,
  seedTrendRowFor,
  seedWaitingReviewDayFor,
  seedWeekRowsFor,
  type SeedPastWeek,
  type SeedReading,
} from '../../debugSeed'
import type { DevClock } from '../../devClock'
import { useCheckIn, useOnboarding, useOptionalQuitPlan, useOptionalWeeklyReview, useSavedReadings, useThemeColors } from '../../hooks'
import type { OnboardingAnswers, ProfileAnswers } from '../../onboardingAnswers'
import { scoreForDay } from '../../scoreSnapshots'
import { scoringQuitPlanFor, tobaccoRowFromOnboarding, type TobaccoRowValues } from '../../quitPlan'
import type { QuitPlanStore } from '../../quitPlanStore'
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
  // `monthlyReviewDue`, `monthlyReviewDueHideWeight`), the Home trend ones (`trendUp`, `trendDown`,
  // `trendDownAreas`, `trendWaiting`, `trendOldConfig`) and the weekly review trend ones (`reviewDayTrendDown`,
  // `reviewDayAreaAdded`) and the Progress ones (`historyEightWeeks`, `historyOneWeek`).
  moveOnboardingFinish?: (completedAt: string) => Promise<void>
  // Writes the scenario's profile to the synced profile row (debugSeedServices.ts). Every load lays that row over the
  // answers (RF-89), so without it a fresh install's empty row blanks the seeded birth year, sex and height.
  saveSyncedProfile?: (profile: ProfileAnswers) => Promise<void>
  // Writes the scenario's weights from the health app, oldest first (debugSeedServices.ts). Needed by `healthWeights`.
  saveHealthWeights?: (weights: readonly HealthWeight[], today: string) => Promise<void>
  // Writes the scenario's blood pressures, oldest first (debugSeedServices.ts). Needed by the `bloodPressure…` scenarios.
  saveReadings?: (readings: readonly SeedReading[]) => Promise<void>
  // Writes the focus and answers of the scenario's past weeks (debugSeedServices.ts). Needed by `historyEightWeeks`.
  savePastWeeks?: (weeks: readonly SeedPastWeek[]) => Promise<void>
  // The tobacco row: a stored row that disagrees with the scenario's tobacco answer is reset to it. Without the store
  // such a row stops the seed with the error state instead.
  openQuitPlanStore?: () => Promise<QuitPlanStore>
}

type Phase = 'seeding' | 'notOnboarded' | 'unknownScenario' | 'error'

// Development-only text, never shown in a release build (the route renders this screen only in a development build with
// the seed flag), so it is plain English and not in core-i18n: a key there would need AZ and JA and hold the
// untranslated-strings gate. The general error keeps the app's string.
const devText = {
  notOnboarded: 'Finish onboarding first',
  unknownScenario: 'Unknown scenario',
} as const

// Writes a seed scenario (debugSeed.ts) and hands back to Home. The route renders this only in a development build
// bundled with EXPO_PUBLIC_E2E_SEED=1. Needs a finished onboarding (the check-in is not loaded before that).
export const DebugSeedScreen = ({
  scenario,
  openCheckInStore,
  onFinished,
  clock,
  moveOnboardingFinish,
  saveSyncedProfile,
  saveHealthWeights,
  saveReadings,
  savePastWeeks,
  openQuitPlanStore,
}: DebugSeedScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const onboarding = useOnboarding()
  const checkIn = useCheckIn()
  const [phase, setPhase] = useState<Phase>('seeding')
  const hasStarted = useRef(false)
  const isReady = onboarding.status === 'ready'
  const { completed, completedAt, update, recordHealthConsent, services, retry: reloadOnboarding } = onboarding
  // Home's scoring sources (Health, weekly answers, quit plan, tobacco row), read when today's score is worked out.
  const { retry, scoringSources } = checkIn
  const readingsEraseCount = useSavedReadings()?.readings.healthEraseCount
  const quitPlan = useOptionalQuitPlan()
  const reloadQuitPlan = quitPlan?.retry
  // The saved weights are in the weekly review's data, which is read when the app opens.
  const reloadWeekly = useOptionalWeeklyReview()?.reload
  // The tobacco row is read before the seed starts, so the live sources hold it (no quit plan provider: nothing to read).
  const isQuitPlanRead = quitPlan === null || quitPlan.status !== 'loading'

  useEffect(() => {
    if (!isReady || hasStarted.current) return
    // Before onboarding is finished the quit plan is never read, so this is checked before waiting for it.
    if (!completed) {
      hasStarted.current = true
      setPhase('notOnboarded')
      return
    }
    if (!isQuitPlanRead) return
    hasStarted.current = true
    if (!isSeedScenarioName(scenario)) {
      setPhase('unknownScenario')
      return
    }
    const chosen = seedScenarioOf(scenario)
    const review = chosen.reviewDay
    if ((review && (!clock || !moveOnboardingFinish)) || (chosen.trend && !moveOnboardingFinish) || (chosen.healthWeights && !saveHealthWeights) || (chosen.bloodPressures && !saveReadings)) {
      setPhase('error')
      return
    }
    const seed = async () => {
      if (chosen.earlierWeeks && !moveOnboardingFinish) throw new Error('A Progress scenario moves onboarding')
      if (chosen.weekDetails && !savePastWeeks) throw new Error('This scenario writes past weeks')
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
      await recordHealthConsent(chosen.healthConsent, i18n.language)
      // The synced profile row too, before any reload lays it over the answers.
      const profile = chosen.onboarding.profile
      if (profile && saveSyncedProfile) await saveSyncedProfile(profile)
      const finishedAt = seedOnboardingFinishFor(scenario, today)
      if (finishedAt && moveOnboardingFinish) await moveOnboardingFinish(finishedAt)
      const weights = seedHealthWeightsFor(scenario, today)
      if (weights.length > 0 && saveHealthWeights) await saveHealthWeights(weights, today)
      const readings = seedReadingsFor(scenario, today)
      if (readings.length > 0 && saveReadings) await saveReadings(readings)
      const pastWeeks = seedPastWeeksFor(scenario, today)
      if (pastWeeks.length > 0 && savePastWeeks) await savePastWeeks(pastWeeks)
      // The live tobacco row is the scoring base: one that disagrees with the scenario (a vape row from an earlier run)
      // is reset to the scenario's answer, or stops the seed when there is no store to reset it with.
      let resetRow: TobaccoRowValues | null = null
      const tobacco = chosen.onboarding.tobacco
      const answeredOn = checkInDayFor(new Date(finishedAt ?? completedAt ?? now.toISOString()))
      const wantedRow = tobacco ? tobaccoRowFromOnboarding(tobacco, answeredOn) : null
      if (wantedRow) {
        const tobaccoStore = openQuitPlanStore ? await openQuitPlanStore() : null
        const stored = tobaccoStore ? await tobaccoStore.load() : scoringSources().tobaccoRow
        if (stored && isOtherTobaccoRow(stored, wantedRow)) {
          if (!tobaccoStore) throw new Error('The stored tobacco row disagrees with the scenario and there is no store to reset it')
          await tobaccoStore.save(wantedRow)
          resetRow = wantedRow
        }
      }
      const store = await openCheckInStore()
      // As in the app's score writer: no row from data a health erase has deleted since (RF-131).
      const eraseCounts = [await store.readHealthEraseCount?.(), readingsEraseCount].filter((count): count is number => count !== undefined)
      for (const record of seedRecordsFor(scenario, today, now)) {
        await store.saveAnswers(record.day, record.answers)
        if (record.doneAt) await store.setDoneAt(record.day, record.doneAt)
      }
      // The Home trend scenarios: the review day's score row, written through the app's snapshot store after the
      // check-ins, so the reload below compares with it (only yesterday is scored again on a load).
      const lastWeek = seedLastWeekFor(scenario, today)
      if (chosen.trend || lastWeek) {
        if (!store.scoreSnapshots || !seededAnswers) throw new Error('Trend seed could not run: no score snapshot store or no seeded answers')
        // Home's sources, with the answers just stored and, after a reset, the row Home reads once it reloads.
        const answers: OnboardingAnswers = seededAnswers
        const sourcesFor = async (day: string) => ({
          ...scoringSources(),
          answers,
          records: await store.loadDays(checkInHistoryFor(day)),
          ...(resetRow ? { tobaccoRow: resetRow, quitPlan: scoringQuitPlanFor(resetRow) } : {}),
        })
        // `trendWaiting`: stops here when data left on the install gives the review day a row (a fresh install has none).
        const waitingDay = seedWaitingReviewDayFor(scenario, today)
        if (waitingDay) checkWaitingReviewDay(waitingDay, (await store.scoreSnapshots.rowFor(waitingDay)) !== null, await sourcesFor(waitingDay))
        const row = seedTrendRowFor(scenario, today, await sourcesFor(today))
        // The Progress scenarios: a row for each past week with a score.
        const weekRows = lastWeek ? seedWeekRowsFor(scenario, today, scoreForDay(lastWeek, await sourcesFor(lastWeek))) : []
        for (const { day, result } of [...(row ? [row] : []), ...weekRows]) {
          await store.scoreSnapshots.save(day, result, { unlessHealthErasedSince: eraseCounts.length > 0 ? Math.min(...eraseCounts) : undefined })
        }
      }
      // Reload from the database, so Home shows exactly what is stored. A moved clock or onboarding day reloads
      // onboarding too. retry() reads the check-in day again from the moved clock, so the check-in loads for the new today
      // (before, it kept the real day until the app next came to the foreground).
      if (finishedAt || hadOffset || (clock?.offsetMs() ?? 0) !== 0) reloadOnboarding()
      retry()
      if (resetRow) reloadQuitPlan?.()
      if (weights.length > 0 || pastWeeks.length > 0) await reloadWeekly?.()
      onFinished()
    }
    seed().catch((error: unknown) => {
      if (__DEV__) console.warn(`[debug seed] ${scenario} failed: ${describeStorageFailure(error)}`)
      setPhase('error')
    })
  }, [
    isReady,
    isQuitPlanRead,
    completed,
    completedAt,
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
    saveSyncedProfile,
    saveHealthWeights,
    saveReadings,
    savePastWeeks,
    reloadWeekly,
    openQuitPlanStore,
    scoringSources,
    reloadQuitPlan,
    i18n.language,
    readingsEraseCount,
  ])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.seed">
      {phase === 'notOnboarded' ? (
        <StatusMessage text={devText.notOnboarded} testID="debug.seed.state.notOnboarded" />
      ) : phase === 'unknownScenario' ? (
        <StatusMessage text={devText.unknownScenario} testID="debug.seed.state.unknownScenario" />
      ) : phase === 'error' ? (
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
