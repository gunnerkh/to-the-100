import { useTheme } from 'expo-router'
import { useState } from 'react'
import type { ColorValue, LayoutChangeEvent, StyleProp, TextLayoutEvent, TextStyle } from 'react-native'
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { tabLabelMaxFontSizeMultiplier, typography } from '../../consts'

export type TabBarLabelProps = {
  title: string
  color: ColorValue
  // From React Navigation: 'beside-icon' on iPad and in landscape, 'below-icon' otherwise.
  position: 'beside-icon' | 'below-icon'
  isChosen: boolean
}

// Size the label is drawn at: 14 pt x the system text scale, capped at 1.2x (about 17 pt).
export const tabLabelTargetSize = (fontScale: number): number =>
  typography.tabLabel * Math.min(fontScale, tabLabelMaxFontSizeMultiplier)

// iOS: smallest font scale that keeps a shrunk label at 14 pt or more. The label is drawn at
// 14 pt x min(system scale, 1.2), so it may shrink back by that factor and no further.
export const tabLabelMinimumFontScale = (fontScale: number): number =>
  1 / Math.max(1, Math.min(fontScale, tabLabelMaxFontSizeMultiplier))

// React Navigation's bar: 49 pt plus the bottom inset; 5 pt above the 28 pt icon, and the label under it.
const defaultBarHeight = 49
const barPadding = 5
const iconHeight = 28
// Room for the tallest line, Japanese; English and Azerbaijani need about 1.2.
const labelLineHeightRatio = 1.5

// RF-173: the label needs more than 49 pt. With a home bar the rest falls in the space above the edge of the screen; on
// a phone without one it was cut there. Null where React Navigation's own height is enough.
export const tabBarHeightFor = ({ bottomInset, fontScale }: { bottomInset: number; fontScale: number }): number | null => {
  const needed = Math.ceil(barPadding + iconHeight + tabLabelTargetSize(fontScale) * labelLineHeightRatio + barPadding)
  return needed > defaultBarHeight + bottomInset ? needed : null
}

type FitInput = {
  target: number
  // Width the label may use, and the label's own width when drawn at 14 pt; null until measured.
  available: number | null
  widthAtBase: number | null
  // Space the label's own margin takes from `available`: the icon gap when beside the icon.
  gap?: number
}

// Android: React Native 0.88 ignores `minimumFontScale` there (Fabric reads only `minimumFontSize`, which JS
// can't set, and shrinks to 4 dp), so the label fits itself: as large as it fits, at most the target and never
// below 14 pt (or below the target, when the system text is set smaller than 100%).
export const fittedTabLabelSize = ({ target, available, widthAtBase, gap = 0 }: FitInput): number => {
  const floor = Math.min(typography.tabLabel, target)
  // Until both widths are measured, draw at the floor: every title fits at 14 pt, so the first frame never
  // shows an ellipsis, and the label only grows from there.
  if (available === null || widthAtBase === null || widthAtBase <= 0) return floor
  // 1 dp spare for rounding in the measurement.
  const fits = (typography.tabLabel * (available - gap - 1)) / widthAtBase
  return Math.max(floor, Math.min(target, fits))
}

// RF-109 (design README, section 5 exception): the tab label grows with system text size only up to 1.2x
// (about 17 pt) and stays on one line. If it doesn't fit, it shrinks to fit, never below 14 pt. Every title
// fits at 14 pt on a 360 dp phone (widest: "Ana səhifə" 66 dp, "マイページ" 70 dp, in 80 dp), so nothing is cut.
// The full title stays with the button: screen readers read it and the iOS long-press large-content viewer
// shows it (React Navigation sets both from the screen's title).
export const TabBarLabel = ({ title, color, position, isChosen }: TabBarLabelProps) => {
  const { fonts } = useTheme()
  const { fontScale } = useWindowDimensions()
  const style = [styles.label, fonts.medium, isChosen && styles.chosen, position === 'beside-icon' && styles.besideIcon, { color }]

  if (Platform.OS === 'android') {
    const gap = position === 'beside-icon' ? besideIconGap : 0
    return <AndroidTabBarLabel title={title} style={style} target={tabLabelTargetSize(fontScale)} gap={gap} />
  }

  return (
    <Text
      maxFontSizeMultiplier={tabLabelMaxFontSizeMultiplier}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={tabLabelMinimumFontScale(fontScale)}
      style={style}
    >
      {title}
    </Text>
  )
}

type AndroidTabBarLabelProps = {
  title: string
  style: StyleProp<TextStyle>
  target: number
  gap: number
}

// Sizes are set in dp with font scaling off, because the target already includes the capped system scale.
const AndroidTabBarLabel = ({ title, style, target, gap }: AndroidTabBarLabelProps) => {
  const [available, setAvailable] = useState<number | null>(null)
  const [widthAtBase, setWidthAtBase] = useState<number | null>(null)
  const fontSize = fittedTabLabelSize({ target, available, widthAtBase, gap })

  const onLayout = (event: LayoutChangeEvent) => setAvailable(event.nativeEvent.layout.width)
  const onMeasure = (event: TextLayoutEvent) => setWidthAtBase(event.nativeEvent.lines[0]?.width ?? null)

  return (
    <View style={styles.androidBox} onLayout={onLayout} testID="tabBarLabel.box">
      <Text allowFontScaling={false} numberOfLines={1} style={[style, { fontSize }]}>
        {title}
      </Text>
      {/* Invisible copy at 14 pt with room to spare, only to measure the title's width. */}
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="tabBarLabel.measure"
      >
        <Text allowFontScaling={false} numberOfLines={1} style={[style, styles.measureText]} onTextLayout={onMeasure} testID="tabBarLabel.measureText">
          {title}
        </Text>
      </View>
    </View>
  )
}

// React Navigation's gap between icon and label when they sit side by side.
const besideIconGap = 5

const styles = StyleSheet.create({
  label: { fontSize: typography.tabLabel, textAlign: 'center', backgroundColor: 'transparent' },
  // Not by colour alone (looks notes, 16).
  chosen: { fontWeight: '600' },
  besideIcon: { marginStart: besideIconGap },
  androidBox: { alignSelf: 'stretch', alignItems: 'center' },
  measure: { position: 'absolute', top: 0, start: 0, width: 1000, opacity: 0 },
  measureText: { fontSize: typography.tabLabel, alignSelf: 'flex-start', marginStart: 0 },
})
