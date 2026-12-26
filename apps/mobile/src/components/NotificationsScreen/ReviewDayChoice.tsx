import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { weekdayTitle } from '../../clockTimes'
import { largeTextFontScale, reviewDayOptions, spacing } from '../../consts'
import type { ReviewDay } from '../../onboardingAnswers'
import { AnswerButton, AppText } from '../OnboardingParts'

export type ReviewDayChoiceProps = {
  selected: ReviewDay
  onSelect: (day: ReviewDay) => void
}

const testIDs: Record<ReviewDay, string> = {
  sat: 'me.notifications.review.day.saturday',
  sun: 'me.notifications.review.day.sunday',
  mon: 'me.notifications.review.day.monday',
}

// Full names (NT7 4). Side by side only when all three fit on one line; else, and from 150% text, all three stack. A mark
// has the same room picked or not, so picking never changes this.
export const ReviewDayChoice = ({ selected, onSelect }: ReviewDayChoiceProps) => {
  const { t, i18n } = useTranslation()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const [room, setRoom] = useState(0)
  const [needed, setNeeded] = useState<number | null>(null)
  const isRow = !isLarge && needed !== null && needed <= room
  const options = reviewDayOptions.map(({ value, weekday }) => ({ value, label: weekdayTitle(i18n.language, weekday) }))
  return (
    <View style={styles.group} onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)} testID="me.notifications.review.day">
      <AppText>{t('settings.notifications.review.day')}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('settings.notifications.review.day')} style={isRow ? styles.row : styles.stack} testID="me.notifications.review.day.options">
        {options.map(({ value, label }) => (
          <AnswerButton
            key={value}
            label={label}
            isSelected={selected === value}
            onPress={() => onSelect(value)}
            layout={isRow ? 'compact' : 'fill'}
            testID={testIDs[value]}
          />
        ))}
      </View>
      {isLarge ? null : (
        <View style={styles.measureRoom} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.measured} onLayout={({ nativeEvent }) => setNeeded(Math.ceil(nativeEvent.layout.width))} testID="me.notifications.review.day.measured">
            {options.map(({ value, label }) => (
              <AnswerButton key={value} label={label} isSelected={false} onPress={() => undefined} layout="compact" />
            ))}
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
    paddingVertical: spacing.cardGap,
  },
  stack: {
    gap: spacing.item,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.item,
  },
  // Wide enough that no name wraps, and drawn nowhere.
  measureRoom: {
    position: 'absolute',
    width: 2000,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
  measured: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: spacing.item,
  },
})
