import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { parseAccountDeleteFakeLink, setAccountDeleteFake } from '../../accountDeleteFake'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugAccountDeleteFakeScreenProps = {
  // The link's query values, unchecked.
  params: Record<string, string | string[] | undefined>
  onFinished: () => void
}

type Phase = 'applying' | 'error'

// Sets the fake delete-account answers for a Maestro flow (accountDeleteFake.ts) and hands back to Home. The route
// renders this only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1. A link it can't read stays here with
// an error, so the flow fails where the cause is.
export const DebugAccountDeleteFakeScreen = ({ params, onFinished }: DebugAccountDeleteFakeScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<Phase>('applying')
  const hasStarted = useRef(false)

  useEffect(() => {
    if (hasStarted.current) return
    hasStarted.current = true
    const link = parseAccountDeleteFakeLink(params)
    if (!link) {
      setPhase('error')
      return
    }
    setAccountDeleteFake(link)
    onFinished()
  }, [params, onFinished])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.accountDeleteFake">
      {phase === 'error' ? (
        <StatusMessage text={t('checkIn.loadError')} testID="debug.accountDeleteFake.state.error" />
      ) : (
        <AppText testID="debug.accountDeleteFake.state.applying">{t('common.loading')}</AppText>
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
