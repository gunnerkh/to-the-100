import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import type { ExtraType } from '../../checkInAnswers'
import { extraOptions, largeTextFontScale, maxFontSizeMultiplier, radius, spacing, typography } from '../../consts'
import type { ExtraBadge } from '../../extraBadges'
import { useThemeColors } from '../../hooks'
import { keepExtraNameWhole } from '../../japaneseBreaks'
import { AppText } from '../OnboardingParts'

// Near the drawings of extras-badges.html, from one set. None is an area's icon on Home.
const extraIcons: Record<ExtraType, ComponentProps<typeof Ionicons>['name']> = {
  waterGoal: 'water-outline',
  sunscreen: 'sunny-outline',
  timeOutdoors: 'partly-sunny-outline',
  // Not a flame: with a number of days under it, that looks like a streak (decision 108).
  sauna: 'thermometer-outline',
  mindfulMinutes: 'flower-outline',
  hobby: 'pencil-outline',
  adventure: 'trail-sign-outline',
}

const columns = 3
const columnGap = spacing.item
// The longest word of a name needs this many times the name's text size (home-and-pillars.md, "Look").
const longestWordWidth = 5.2

const columnWidthFor = (screenWidth: number): number =>
  (screenWidth - 2 * spacing.screenPadding - 2 * spacing.card - (columns - 1) * columnGap) / columns

// Under each other, with the words beside the circle: at large text, or when a name would break inside a word.
const isStackedFor = ({ width, fontScale }: { width: number; fontScale: number }): boolean =>
  fontScale >= largeTextFontScale || columnWidthFor(width) < longestWordWidth * typography.secondary * Math.min(fontScale, maxFontSizeMultiplier)

const rowsOf = (badges: readonly ExtraBadge[], size: number): ExtraBadge[][] =>
  Array.from({ length: Math.ceil(badges.length / size) }, (_, row) => badges.slice(row * size, (row + 1) * size))

export type ExtraBadgesProps = {
  // In the check-in's order (`extraBadgesFor`).
  badges: readonly ExtraBadge[]
  title: string
  // The card. `<testID>.<id>` is a badge.
  testID: string
}

// The card with the badges on Home and in a past week. Not a button; the same look for 1 day and 7. Without a tick there is
// no card, and nothing says so.
export const ExtraBadges = ({ badges, title, testID }: ExtraBadgesProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isStacked = isStackedFor(useWindowDimensions())
  if (badges.length === 0) return null

  const badge = ({ extra, days }: ExtraBadge) => {
    const option = extraOptions.find(({ value }) => value === extra)
    if (!option) return null
    const name = t(option.labelKey)
    const count = t('weeklyReview.value.days', { count: days })
    return (
      <View
        key={extra}
        accessible
        accessibilityLabel={t('home.rowA11yLabel', { label: name, value: count })}
        style={isStacked ? styles.stackedBadge : styles.badge}
        testID={`${testID}.${option.id}`}
      >
        <View style={[styles.circle, { backgroundColor: themeColors.highlight }]}>
          <Ionicons name={extraIcons[extra]} size={iconSize} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" />
        </View>
        <View style={isStacked ? styles.wordsBeside : styles.wordsUnder}>
          <AppText variant="small" isCentred={!isStacked}>
            {keepExtraNameWhole(name)}
          </AppText>
          <AppText variant="secondary" isCentred={!isStacked}>
            {count}
          </AppText>
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID={testID}>
      <AppText variant="question">{title}</AppText>
      {rowsOf(badges, isStacked ? 1 : columns).map((row) => (
        <View key={row[0]?.extra} style={styles.row} testID={`${testID}.row`}>
          {row.map(badge)}
          {/* Empty places keep the last badges at the start side. */}
          {isStacked ? null : Array.from({ length: columns - row.length }, (_, place) => <View key={place} style={styles.badge} />)}
        </View>
      ))}
    </View>
  )
}

const circleSize = 56
const iconSize = 30

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    columnGap,
  },
  badge: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  stackedBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  circle: {
    width: circleSize,
    height: circleSize,
    borderRadius: circleSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordsUnder: {
    alignSelf: 'stretch',
  },
  wordsBeside: {
    flex: 1,
  },
})
