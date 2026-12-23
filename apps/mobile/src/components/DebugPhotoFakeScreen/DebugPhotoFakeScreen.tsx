import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { parsePhotoFakeLink, type PhotoFake } from '../../photoFake'
import { AppText, StatusMessage } from '../OnboardingParts'

export type DebugPhotoFakeScreenProps = {
  // The link's query values, unchecked.
  params: Record<string, string | string[] | undefined>
  store: (fake: PhotoFake) => Promise<void>
  onFinished: () => void
}

type Phase = 'applying' | 'error'

// Stores the photo failures for Malik's cases (photoFake.ts) and hands back to Home. The route renders this
// only in a development build bundled with EXPO_PUBLIC_E2E_SEED=1. A link it can't read, or can't store, stays here
// with an error, so a wrong link is seen at once.
export const DebugPhotoFakeScreen = ({ params, store, onFinished }: DebugPhotoFakeScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<Phase>('applying')
  const hasStarted = useRef(false)

  useEffect(() => {
    if (hasStarted.current) return
    hasStarted.current = true
    const fake = parsePhotoFakeLink(params)
    if (!fake) {
      setPhase('error')
      return
    }
    store(fake).then(onFinished, () => setPhase('error'))
  }, [params, store, onFinished])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="debug.photoFake">
      {phase === 'error' ? (
        <StatusMessage text={t('checkIn.loadError')} testID="debug.photoFake.state.error" />
      ) : (
        <AppText testID="debug.photoFake.state.applying">{t('common.loading')}</AppText>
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
