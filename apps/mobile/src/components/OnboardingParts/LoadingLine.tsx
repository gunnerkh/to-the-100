import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from './AppText'

export type LoadingLineProps = { testID: string }

// A spinner with "Loading…", for a wait that is already long enough to show (`useDelayedFlag`). Announced once, when it
// appears: by the polite live region on Android, by an announcement on iOS, which has no live regions.
export const LoadingLine = ({ testID }: LoadingLineProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const text = t('common.loading')
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [text])
  return (
    <View style={styles.line} accessibilityLiveRegion="polite" testID={testID}>
      <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <AppText>{text}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  line: {
    alignItems: 'center',
    gap: spacing.item,
  },
})
