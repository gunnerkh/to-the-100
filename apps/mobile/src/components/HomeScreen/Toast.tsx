import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect } from 'react'
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, radius, spacing, toastDurationMs, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ToastProps = {
  text: string
  onHide: () => void
  testID: string
  // Distance from the bottom edge, to sit above a footer; the default suits Home.
  bottom?: number
}

// A small message at the bottom that goes by itself. Read out once; no animation, so nothing to reduce.
export const Toast = ({ text, onHide, testID, bottom = spacing.section }: ToastProps) => {
  const themeColors = useThemeColors()

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(text)
    const timer = setTimeout(onHide, toastDurationMs)
    return () => clearTimeout(timer)
  }, [text, onHide])

  return (
    <View
      accessibilityLiveRegion="polite"
      testID={testID}
      style={[styles.toast, { bottom, backgroundColor: themeColors.surface, borderColor: themeColors.divider }]}
    >
      <Ionicons name="checkmark-circle" size={22} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.text, { color: themeColors.text }]}>
        {text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    start: spacing.screenPadding,
    end: spacing.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  text: {
    flex: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
})
