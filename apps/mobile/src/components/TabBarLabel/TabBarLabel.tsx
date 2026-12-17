import type { ColorValue } from 'react-native'
import { StyleSheet, Text, useWindowDimensions } from 'react-native'
import { tabLabelMaxFontSizeMultiplier, typography } from '../../consts'

export type TabBarLabelProps = {
  title: string
  color: ColorValue
}

// Smallest font scale that keeps a shrunk label at 14 pt or more: the label is drawn at
// 14 pt x min(system scale, 1.2), so it may shrink back by that factor and no further.
export const tabLabelMinimumFontScale = (fontScale: number): number =>
  1 / Math.max(1, Math.min(fontScale, tabLabelMaxFontSizeMultiplier))

// RF-109 (design README, section 5 exception): the tab label grows with system text size only up to 1.2x
// (about 17 pt) and stays on one line. If it still doesn't fit, it shrinks to fit, never below 14 pt.
// The full title stays with the button: screen readers read it and the iOS long-press
// large-content viewer shows it (React Navigation sets both from the screen's title).
export const TabBarLabel = ({ title, color }: TabBarLabelProps) => {
  const { fontScale } = useWindowDimensions()
  return (
    <Text
      maxFontSizeMultiplier={tabLabelMaxFontSizeMultiplier}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={tabLabelMinimumFontScale(fontScale)}
      style={[styles.label, { color }]}
    >
      {title}
    </Text>
  )
}

const styles = StyleSheet.create({
  label: { fontSize: typography.tabLabel, fontWeight: '500', textAlign: 'center' },
})
