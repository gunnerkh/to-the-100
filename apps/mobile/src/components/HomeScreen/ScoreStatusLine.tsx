import Ionicons from '@expo/vector-icons/Ionicons'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { maxFontSizeMultiplier, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { ScoreStatus } from '../../homeState'

export type TrendIconName = 'arrow-up' | 'arrow-down' | 'remove'

export const trendIconFor = (status: ScoreStatus): TrendIconName | null => {
  if (status.kind !== 'trend') return null
  if (status.change > 0) return 'arrow-up'
  if (status.change < 0) return 'arrow-down'
  return 'remove'
}

const statusLineHeight = typography.body * 1.3
const trendIconSize = 18

// The status line's text scale, capped like the text itself: the arrow and Home's placeholder bar follow it (Halimat, #423).
export const useStatusLineHeight = (): { lineHeight: number; iconSize: number } => {
  const textScale = Math.min(useWindowDimensions().fontScale, maxFontSizeMultiplier)
  return { lineHeight: statusLineHeight * textScale, iconSize: trendIconSize * textScale }
}

export type ScoreStatusLineProps = {
  text: string
  icon: TrendIconName | null
  testID: string
  iconTestID: string
}

// The score card's one status line (score display rules decision table): the trend arrow, then the text, which wraps
// whole at large text (never cut to one line). Home's score card and weekly review step 1 use it.
export const ScoreStatusLine = ({ text, icon, testID, iconTestID }: ScoreStatusLineProps) => {
  const themeColors = useThemeColors()
  const { lineHeight, iconSize } = useStatusLineHeight()
  return (
    <View style={styles.statusRow}>
      {icon ? (
        // Top-aligned with the first line when the status wraps.
        <Ionicons
          name={icon}
          size={iconSize}
          color={themeColors.secondaryText}
          style={{ marginTop: (lineHeight - iconSize) / 2 }}
          accessibilityElementsHidden
          importantForAccessibility="no"
          testID={iconTestID}
        />
      ) : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} testID={testID} style={[styles.status, { color: themeColors.text }]}>
        {text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  status: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: statusLineHeight,
  },
})
