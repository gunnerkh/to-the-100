import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { parseAppLockFakeLink, type AppLockFakeLink } from '../../appLockFake'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugAppLockFakeScreenProps = {
  // The link's query values, unchecked.
  params: Record<string, string | string[] | undefined>
  store: (link: AppLockFakeLink) => Promise<void>
  onFinished: () => void
}

type Phase = 'applying' | 'error'

// Stores the fake app lock prompt for a Maestro flow (appLockFake.ts) and hands back to Home. The route renders this
// only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1. A link it can't read, or can't store, stays here
// with an error, so the flow fails where the cause is.
export const DebugAppLockFakeScreen = ({ params, store, onFinished }: DebugAppLockFakeScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<Phase>('applying')
  const hasStarted = useRef(false)

  useEffect(() => {
    if (hasStarted.current) return
    hasStarted.current = true
    const link = parseAppLockFakeLink(params)
    if (!link) {
      setPhase('error')
      return
    }
    store(link).then(onFinished, () => setPhase('error'))
  }, [params, store, onFinished])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.appLockFake">
      {phase === 'error' ? (
        <StatusMessage text={t('checkIn.loadError')} testID="debug.appLockFake.state.error" />
      ) : (
        <AppText testID="debug.appLockFake.state.applying">{t('common.loading')}</AppText>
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
