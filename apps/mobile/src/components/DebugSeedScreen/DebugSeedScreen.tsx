import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { checkInDayFor } from '../../checkInAnswers'
import type { CheckInStore } from '../../checkInStore'
import { spacing } from '../../consts'
import { isSeedScenarioName, seedRecordsFor, seedScenarios } from '../../debugSeed'
import { useCheckIn, useOnboarding, useThemeColors } from '../../hooks'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugSeedScreenProps = {
  // The `scenario` query value of the link, unchecked.
  scenario: string | undefined
  openCheckInStore: () => Promise<CheckInStore>
  // Called once the records are stored and the check-in has reloaded them.
  onFinished: () => void
}

type Phase = 'seeding' | 'error'

// Writes a seed scenario (debugSeed.ts) and hands back to Home. The route renders this only in a development build
// bundled with EXPO_PUBLIC_E2E_SEED=1. Needs a finished onboarding (the check-in is not loaded before that).
export const DebugSeedScreen = ({ scenario, openCheckInStore, onFinished }: DebugSeedScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const onboarding = useOnboarding()
  const checkIn = useCheckIn()
  const [phase, setPhase] = useState<Phase>('seeding')
  const hasStarted = useRef(false)
  const isReady = onboarding.status === 'ready'
  const { completed, update, recordHealthConsent, services } = onboarding
  const { retry } = checkIn

  useEffect(() => {
    if (!isReady || hasStarted.current) return
    hasStarted.current = true
    if (!completed || !isSeedScenarioName(scenario)) {
      setPhase('error')
      return
    }
    const seed = async () => {
      const chosen = seedScenarios[scenario]
      update((answers) => ({ ...answers, ...chosen.onboarding }))
      // Queued after the answers above, so once it resolves both are stored.
      await recordHealthConsent(chosen.healthConsent)
      const now = services.now()
      const store = await openCheckInStore()
      for (const record of seedRecordsFor(scenario, checkInDayFor(now), now)) {
        await store.saveAnswers(record.day, record.answers)
        if (record.doneAt) await store.setDoneAt(record.day, record.doneAt)
      }
      // Reload from the database, so Home shows exactly what is stored.
      retry()
      onFinished()
    }
    seed().catch(() => setPhase('error'))
  }, [isReady, completed, scenario, update, recordHealthConsent, services, openCheckInStore, retry, onFinished])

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
