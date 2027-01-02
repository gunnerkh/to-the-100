import { checkInDayFor } from '@tothe100/core-scoring'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import type { CheckInStore } from '../../checkInStore'
import { spacing } from '../../consts'
import type { DevClock } from '../../devClock'
import { useCheckIn, useOnboarding, useOptionalQuitPlan, useThemeColors } from '../../hooks'
import { tobaccoRowFromOnboarding, withQuitDate } from '../../quitPlan'
import { parseQuitPlanSeed, quitPlanSeedClockOffsetMs, quitPlanSeedRecords, seedTobaccoAnswers, type QuitPlanSeedParams } from '../../quitPlanSeed'
import type { QuitPlanStore } from '../../quitPlanStore'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugQuitPlanSeedScreenProps = {
  // The link's query values, unchecked (quitPlanSeed.ts).
  params: QuitPlanSeedParams
  openCheckInStore: () => Promise<CheckInStore>
  openQuitPlanStore: () => Promise<QuitPlanStore>
  // The dev clock behind `services.now()` (devClock.ts). Every seed moves it.
  clock: Pick<DevClock, 'realNow' | 'setOffsetMs'>
  // Called once everything is stored and the providers were asked to read it again.
  onFinished: () => void
}

type Phase = 'seeding' | 'error'

// Writes a quit-plan seed (quitPlanSeed.ts, Malik's QF1) and hands back to Home. The route renders this only in a
// development build bundled with EXPO_PUBLIC_E2E_SEED=1. Needs a finished onboarding.
export const DebugQuitPlanSeedScreen = ({ params, openCheckInStore, openQuitPlanStore, clock, onFinished }: DebugQuitPlanSeedScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const onboarding = useOnboarding()
  const { retry: reloadCheckIn } = useCheckIn()
  const quitPlan = useOptionalQuitPlan()
  const reloadQuitPlan = quitPlan?.retry
  const [phase, setPhase] = useState<Phase>('seeding')
  const hasStarted = useRef(false)
  const isReady = onboarding.status === 'ready'
  const { completed, completedAt, update, recordHealthConsent, retry: reloadOnboarding } = onboarding

  useEffect(() => {
    if (!isReady || hasStarted.current) return
    hasStarted.current = true
    const seed = parseQuitPlanSeed(params)
    if (!completed || !seed) {
      setPhase('error')
      return
    }
    const run = async () => {
      // The clock first: every day below is counted from the moved today.
      clock.setOffsetMs(quitPlanSeedClockOffsetMs(seed.today, clock.realNow()))
      if (seed.kind === 'plan') {
        const tobacco = seedTobaccoAnswers(seed.tobacco)
        update((answers) => ({ ...answers, tobacco }))
        // Queued after the answers above, so once it resolves both are stored.
        await recordHealthConsent(true, i18n.language)
        const answeredOn = completedAt ? checkInDayFor(new Date(completedAt)) : seed.today
        const row = tobaccoRowFromOnboarding(tobacco, answeredOn)
        if (!row) throw new Error('The seed tobacco answer has no row')
        await (await openQuitPlanStore()).save(withQuitDate(row, seed.quitDate))
        const checkIns = await openCheckInStore()
        for (const record of quitPlanSeedRecords(seed)) await checkIns.saveAnswers(record.day, record.answers)
      }
      // Read everything again for the moved today: onboarding reloads the check-in and the weekly review; the quit
      // plan reads its row (and meets the anniversary there).
      reloadOnboarding()
      reloadCheckIn()
      reloadQuitPlan?.()
      onFinished()
    }
    run().catch(() => setPhase('error'))
  }, [
    isReady,
    completed,
    completedAt,
    params,
    update,
    recordHealthConsent,
    openQuitPlanStore,
    openCheckInStore,
    clock,
    reloadOnboarding,
    reloadCheckIn,
    reloadQuitPlan,
    onFinished,
    i18n.language,
  ])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.seedQuitPlan">
      {phase === 'error' ? (
        <StatusMessage text={t('checkIn.loadError')} testID="debug.seedQuitPlan.state.error" />
      ) : (
        <AppText testID="debug.seedQuitPlan.state.seeding">{t('common.loading')}</AppText>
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
