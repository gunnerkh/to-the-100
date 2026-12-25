import Ionicons from '@expo/vector-icons/Ionicons'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { ScoreStatus } from '../../homeState'
import type { WhyTrend } from '../../whyScoreMoved'

export type TrendIconName = 'arrow-up' | 'arrow-down' | 'arrow-forward'

// One arrow for Home, weekly review step 1 and Why your score moved, so the three never drift. "Same" is a level arrow,
// never a minus sign: that reads as "lower" and is the steppers' "Less" (score display rules, trend icon, RF-113 item 10).
export const trendIconFor = (status: ScoreStatus | WhyTrend): TrendIconName | null => {
  if (status.kind !== 'trend') return null
  if (status.change > 0) return 'arrow-up'
  if (status.change < 0) return 'arrow-down'
  return 'arrow-forward'
}

const statusLineHeight = lineHeights.body
const trendIconSize = 18

// The status line's text scale, capped like the text itself: the arrow and Home's placeholder bar follow it (Halimat, #423).
export const useStatusLineHeight = (): { lineHeight: number; iconSize: number } => {
  const textScale = Math.min(useWindowDimensions().fontScale, maxFontSizeMultiplier)
  return { lineHeight: statusLineHeight * textScale, iconSize: trendIconSize * textScale }
}

export type ScoreStatusLineProps = {
  text: string
  // The end of `text` that looks like a link ("See why"), when the whole card is the button (RF-156). Look only: it has
  // no press of its own. A text that doesn't end with it is shown plain.
  linkPart?: string
  icon: TrendIconName | null
  testID: string
  iconTestID: string
}

// The score card's one status line (score display rules decision table): the trend arrow, then the text, which wraps
// whole at large text (never cut to one line). Home's score card, weekly review step 1 and Why your score moved use it.
export const ScoreStatusLine = ({ text, linkPart, icon, testID, iconTestID }: ScoreStatusLineProps) => {
  const themeColors = useThemeColors()
  const { lineHeight, iconSize } = useStatusLineHeight()
  const link = linkPart && text.endsWith(linkPart) ? linkPart : null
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
        {link ? (
          <>
            {text.slice(0, -link.length)}
            <Text style={[styles.link, { color: themeColors.accent }]}>{link}</Text>
          </>
        ) : (
          text
        )}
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
  // As TextLink's label.
  link: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
})
