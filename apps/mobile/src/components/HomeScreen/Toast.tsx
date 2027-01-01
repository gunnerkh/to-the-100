import { useEffect, type ComponentProps } from 'react'
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, radius, spacing, toastDurationMs, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { notSavedToast } from '../../notSavedToast'
import { SmallIcon } from '../SmallIcon'

export type ToastProps = {
  text: string
  onHide: () => void
  testID: string
  // Distance from the bottom edge, to sit above a footer; the default suits Home.
  bottom?: number
  icon?: ComponentProps<typeof SmallIcon>['name']
  durationMs?: number
  // Read only then, after what the screen reader is saying. Without it: at once.
  readAfterMs?: number
}

/**
 * One toast at a time, all in the same place: this one takes "That wasn't saved" away, which would cover it for up to 10
 * seconds, and goes when that one comes.
 */
export const Toast = (props: ToastProps) => {
  const { text, onHide } = props
  useEffect(() => {
    notSavedToast.dismiss()
  }, [text])
  useEffect(
    () =>
      notSavedToast.subscribe(() => {
        if (notSavedToast.current()) onHide()
      }),
    [onHide],
  )
  return <ToastView {...props} />
}

// A small message at the bottom that goes by itself. Read out once; no animation, so nothing to reduce.
export const ToastView = ({ text, onHide, testID, bottom = spacing.section, icon = 'checkmark-circle', durationMs = toastDurationMs, readAfterMs }: ToastProps) => {
  const themeColors = useThemeColors()

  useEffect(() => {
    if (readAfterMs === undefined) {
      AccessibilityInfo.announceForAccessibility(text)
      return undefined
    }
    const timer = setTimeout(() => AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true }), readAfterMs)
    return () => clearTimeout(timer)
  }, [text, readAfterMs])
  useEffect(() => {
    const timer = setTimeout(onHide, durationMs)
    return () => clearTimeout(timer)
  }, [text, onHide, durationMs])

  return (
    <View
      // A live region would read it at once on Android, and then a second time.
      accessibilityLiveRegion={readAfterMs === undefined ? 'polite' : 'none'}
      testID={testID}
      style={[styles.toast, { bottom, backgroundColor: themeColors.surface, borderColor: themeColors.divider }]}
    >
      <SmallIcon name={icon} size={22} color={themeColors.accent} />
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
