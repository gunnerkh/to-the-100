import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { applySnapFakeLink, isFakeAiControls, parseSnapFakeLink } from '../../snapFakeLink'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugSnapFakeScreenProps = {
  // The link's query values, unchecked.
  params: Record<string, string | string[] | undefined>
  // The app's AI client; only the fake one (a development build without a backend) has the controls.
  client: unknown
  timeZone: string
  now: () => Date
  onFinished: () => void
}

type Phase = 'applying' | 'error'

// Switches the fake AI client for a Maestro flow (snapFakeLink.ts) and hands back to Home. The route renders this
// only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1. A link it can't apply (unknown value, or the
// real client because a backend is configured) stays here with an error, so the flow fails where the cause is.
export const DebugSnapFakeScreen = ({ params, client, timeZone, now, onFinished }: DebugSnapFakeScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<Phase>('applying')
  const hasStarted = useRef(false)

  useEffect(() => {
    if (hasStarted.current) return
    hasStarted.current = true
    const link = parseSnapFakeLink(params)
    if (!link || !isFakeAiControls(client)) {
      setPhase('error')
      return
    }
    applySnapFakeLink(client, link, { now: now(), timeZone })
    onFinished()
  }, [params, client, timeZone, now, onFinished])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.snapFake">
      {phase === 'error' ? (
        <StatusMessage text={t('checkIn.loadError')} testID="debug.snapFake.state.error" />
      ) : (
        <AppText testID="debug.snapFake.state.applying">{t('common.loading')}</AppText>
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
