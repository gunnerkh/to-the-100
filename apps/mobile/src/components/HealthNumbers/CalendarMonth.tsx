import { memo, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { addMonths, calendarWeeks, daysInWeek, isMonthIn, type MonthRange } from '../../calendar'
import { largeTextFontScale, lineHeights, maxFontSizeMultiplier, minTapTarget, primaryButtonHeight, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import type { CalendarText } from './calendarText'
import { useScrollToWeek } from './hooks'
import { WhenScroll } from './WhenScroll'

export type CalendarMonthProps = {
  title: ReactNode
  month: string
  chosenDay: string
  range: MonthRange
  // 0 = Sunday.
  firstWeekday: number
  text: CalendarText
  // The chosen day must be in view.
  isJustOpened: boolean
  onBack: () => void
  onChooseDay: (day: string) => void
  onShowMonth: (month: string) => void
  onOpenMonths: () => void
  onDone: () => void
  monthRef: Ref<ViewInstance>
}

type DayButtonProps = {
  day: string
  isChosen: boolean
  isLarge: boolean
  text: CalendarText
  themeColors: ReturnType<typeof useThemeColors>
  onChoose: (day: string) => void
}

// Memo: a tap on a day draws two days again, not the whole month.
const DayButton = memo(({ day, isChosen, isLarge, text, themeColors, onChoose }: DayButtonProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={text.daySpoken(day)}
    accessibilityState={{ selected: isChosen }}
    onPress={() => onChoose(day)}
    testID={`healthNumbers.when.calendar.day${Number(day.slice(8))}`}
    style={({ pressed }) => [styles.day, isLarge && styles.dayLarge, { opacity: pressed ? 0.6 : 1 }]}
  >
    <View style={[styles.circle, isChosen && { backgroundColor: themeColors.accent }]}>
      <Text maxFontSizeMultiplier={dayMaxFontScale} style={[styles.dayText, isChosen && styles.dayTextChosen, { color: isChosen ? themeColors.onAccent : themeColors.text }]}>
        {Number(day.slice(8))}
      </Text>
    </View>
  </Pressable>
))
DayButton.displayName = 'DayButton'

/** One month of the calendar (design 4.6): arrows, month name, days and the chosen day in words. */
export const CalendarMonth = ({ title, month, chosenDay, range, firstWeekday, text, isJustOpened, onBack, onChooseDay, onShowMonth, onOpenMonths, onDone, monthRef }: CalendarMonthProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  const { scrollRef, onWindowLayout, onWeeksLayout, onWeekLayout } = useScrollToWeek(isJustOpened)
  const monthText = text.monthAndYear(month)

  const arrow = (direction: 'previous' | 'next') => {
    const target = addMonths(month, direction === 'next' ? 1 : -1)
    // Its place stays, so the other parts don't move.
    if (!isMonthIn(target, range)) return <View style={styles.arrowPlace} />
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(direction === 'next' ? 'healthNumbers.when.nextMonthA11y' : 'healthNumbers.when.previousMonthA11y')}
        onPress={() => onShowMonth(target)}
        testID={`healthNumbers.when.calendar.${direction}`}
        style={({ pressed }) => [styles.arrowPlace, styles.arrow, { borderColor: themeColors.border, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
      >
        <SmallIcon name={direction === 'next' ? 'chevron-forward' : 'chevron-back'} size={24} color={themeColors.accent} />
      </Pressable>
    )
  }

  const name = (
    <Pressable
      ref={monthRef}
      accessibilityRole="button"
      accessibilityLabel={t('healthNumbers.when.chooseMonthA11y', { month: monthText })}
      onPress={onOpenMonths}
      testID="healthNumbers.when.calendar.month"
      style={({ pressed }) => [styles.name, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.nameText, { color: themeColors.accent }]}>
        {monthText}
      </Text>
      <SmallIcon name="chevron-down" size={22} color={themeColors.accent} />
    </Pressable>
  )

  return (
    <WhenScroll ref={scrollRef} onBack={onBack} onLayout={onWindowLayout}>
      <View style={styles.title}>{title}</View>
      {isLarge ? name : null}
      <View style={styles.monthRow}>
        {arrow('previous')}
        {isLarge ? null : name}
        {arrow('next')}
      </View>
      {/* Every day says its whole date. */}
      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="healthNumbers.when.calendar.weekdays">
        {Array.from({ length: daysInWeek }, (_, index) => (
          <Text key={index} maxFontSizeMultiplier={weekdayMaxFontScale} style={[styles.weekday, { color: themeColors.secondaryText }]}>
            {text.weekday((firstWeekday + index) % daysInWeek)}
          </Text>
        ))}
      </View>
      <View style={isLarge ? styles.weeksLarge : styles.weeks} onLayout={onWeeksLayout} testID="healthNumbers.when.calendar.weeks">
        {calendarWeeks(month, firstWeekday, range).map((days, week) => (
          <View key={week} style={styles.week} onLayout={days.includes(chosenDay) ? onWeekLayout : undefined}>
            {days.map((day, place) => (
              <View key={place} style={styles.place}>
                {day === null ? null : <DayButton day={day} isChosen={day === chosenDay} isLarge={isLarge} text={text} themeColors={themeColors} onChoose={onChooseDay} />}
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={styles.below}>
        {/* From 150% a long date takes two lines and a short one doesn't: with less room, the days moved after a tap. */}
        <View style={isLarge && { minHeight: 2 * lineHeights.body * Math.min(fontScale, maxFontSizeMultiplier) }} testID="healthNumbers.when.calendar.chosenRoom">
          <AppText variant="strong" testID="healthNumbers.when.calendar.chosen">
            {text.dayInFull(chosenDay)}
          </AppText>
        </View>
        <PrimaryButton label={t('common.done')} onPress={onDone} testID="healthNumbers.when.calendar.done" />
      </View>
    </WhenScroll>
  )
}

// Only here text stops growing earlier: at 200% the days touched each other and read as one long number (Halimat, 27 Dec 2026).
const dayMaxFontScale = 1.5
const weekdayMaxFontScale = 1.2
const mostWeeks = 6

const styles = StyleSheet.create({
  title: {
    marginHorizontal: 4,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.item,
  },
  arrowPlace: {
    width: minTapTarget,
    height: minTapTarget,
  },
  arrow: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: minTapTarget / 2,
    borderWidth: 1,
  },
  name: {
    flexShrink: 1,
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
  },
  nameText: {
    flexShrink: 1,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: typography.secondary,
    lineHeight: 28,
  },
  // Always the room of six weeks: with less, the arrows moved and the next tap on one could land on a day.
  weeks: {
    minHeight: mostWeeks * minTapTarget,
  },
  weeksLarge: {
    minHeight: mostWeeks * primaryButtonHeight,
  },
  place: {
    flex: 1,
  },
  day: {
    height: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLarge: {
    height: primaryButtonHeight,
  },
  circle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  dayTextChosen: {
    fontWeight: '600',
  },
  below: {
    gap: spacing.cardGap,
    marginTop: spacing.cardGap,
    marginHorizontal: 4,
  },
})
