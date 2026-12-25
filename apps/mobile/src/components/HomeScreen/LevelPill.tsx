import Ionicons from '@expo/vector-icons/Ionicons'
import type { Level } from '@tothe100/core-scoring'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import { levelLabelKeys, lineHeights, maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { QuitPhase } from '../../quitPlan'

type ShownLevel = keyof typeof levelLabelKeys

export const isShownLevel = (level: Level): level is ShownLevel => level in levelLabelKeys

export type LevelPillProps = {
  level: Level
  quitPhase: QuitPhase | null
  // Home's quit plan pill ends in "›" because the row opens. Area detail's header doesn't, so it leaves it off.
  showChevron?: boolean
  // Beside a page title: more room and bold, as drawn (screens-1.html 6).
  isLarge?: boolean
  testID?: string
}

// The level word in a tinted pill (G24-G26): neutral, honey, green with a tick. The word is always there,
// so the colour never carries the meaning alone. "—" for an area with no data, never 0. With an active quit plan the
// pill follows the plan, never the points: "Quit plan" ahead, "Quit plan · day {day}" from day 1 (quit-plan 4).
// Used by the Home area row and the area detail header (pillar-detail 3).
export const LevelPill = ({ level, quitPhase, showChevron = true, isLarge = false, testID }: LevelPillProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  if (level === 'quitPlan' || quitPhase) {
    const label = quitPhase && quitPhase.kind !== 'ahead' ? t('home.areas.quitPlanDay', { day: quitPhase.day }) : t('home.areas.quitPlan')
    return (
      <View testID={testID} style={[styles.pill, isLarge && styles.largePill, styles.outlinePill, { borderColor: themeColors.accent }]}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillText, isLarge && styles.largeText, { color: themeColors.accent }]}>
          {showChevron ? `${label} ›` : label}
        </Text>
      </View>
    )
  }
  if (!isShownLevel(level)) {
    return (
      <Text testID={testID} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillText, isLarge && styles.largeText, { color: themeColors.secondaryText }]}>
        —
      </Text>
    )
  }
  const background = { gettingStarted: themeColors.levelNeutral, good: themeColors.levelGood, great: themeColors.levelGreat }[level]
  return (
    <View testID={testID} style={[styles.pill, isLarge && styles.largePill, { backgroundColor: background }]}>
      {level === 'great' ? <Ionicons name="checkmark" size={16} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" /> : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillText, isLarge && styles.largeText, { color: themeColors.text }]}>
        {t(levelLabelKeys[level])}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.button,
    paddingHorizontal: spacing.item,
    paddingVertical: 2,
  },
  largePill: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  largeText: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  outlinePill: {
    borderWidth: 1,
  },
  pillText: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
})
