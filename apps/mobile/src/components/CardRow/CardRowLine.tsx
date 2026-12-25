import type { ReactNode } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, lineHeights, maxFontSizeMultiplier, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type CardRowLineProps = {
  label: string
  // Before the label.
  icon?: ReactNode
  // At the end of the line: a chevron or the share icon.
  end?: ReactNode
  // "On" or "Off": at the end of the line, from 150% text under the label.
  state?: ReactNode
}

export const CardRowLine = ({ label, icon, end, state }: CardRowLineProps) => {
  const themeColors = useThemeColors()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  return (
    <>
      <View style={styles.line}>
        {icon}
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
          {label}
        </Text>
        {isLarge ? null : state}
        {end}
      </View>
      {isLarge ? state : null}
    </>
  )
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  label: {
    flex: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
})
