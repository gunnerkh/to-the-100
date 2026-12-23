import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from './AppText'

export type LoadingLineProps = {
  testID: string
  // Already announced: the screen it is on is drawn again.
  isSilent?: boolean
}

// A spinner with "Loading…", for a wait that is already long enough to show (`useDelayedFlag`). Announced once, when it
// appears: by the polite live region on Android, by an announcement on iOS, which has no live regions.
export const LoadingLine = ({ testID, isSilent = false }: LoadingLineProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const text = t('common.loading')
  const isQuiet = useRef(isSilent)
  useEffect(() => {
    if (Platform.OS === 'ios' && !isQuiet.current) AccessibilityInfo.announceForAccessibility(text)
  }, [text])
  return (
    <View style={styles.line} accessibilityLiveRegion={isSilent ? 'none' : 'polite'} testID={testID}>
      <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <AppText>{text}</AppText>
    </View>
  )
}

// The space the line takes, so that nothing moves when it shows. Not seen and not read.
export const LoadingLineRoom = () => {
  const { t } = useTranslation()
  return (
    <View style={[styles.line, styles.hidden]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ActivityIndicator animating={false} hidesWhenStopped={false} />
      <AppText>{t('common.loading')}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  line: {
    alignItems: 'center',
    gap: spacing.item,
  },
  hidden: {
    opacity: 0,
  },
})
