import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { monthsIn, yearsIn, type MonthRange } from '../../calendar'
import { largeTextFontScale, lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, selectionFrame, type AppTextProps } from '../OnboardingParts'
import type { CalendarText } from './calendarText'
import { WhenScroll } from './WhenScroll'

export type MonthPickerProps = {
  year: number
  range: MonthRange
  text: CalendarText
  onBack: () => void
  onChooseYear: (year: number) => void
  // "YYYY-MM".
  onChooseMonth: (month: string) => void
  headingRef: AppTextProps['ref']
}

type Choice = { testID: string; label: string; isSelected?: boolean; onPress: () => void }

/** Any month of the range in two taps (design 4.6): a year is only marked, a month goes back to the calendar. */
export const MonthPicker = ({ year, range, text, onBack, onChooseYear, onChooseMonth, headingRef }: MonthPickerProps) => {
  const { t } = useTranslation()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  // "September" is wider than a third of a 360 pt phone before 150%.
  const monthColumns = isLarge ? 1 : fontScale > threeMonthsMaxFontScale ? 2 : 3
  const years = yearsIn(range).map((value) => ({ testID: `healthNumbers.when.year.y${value}`, label: text.yearName(value), isSelected: value === year, onPress: () => onChooseYear(value) }))
  const months = monthsIn(year, range).map((month) => ({ testID: `healthNumbers.when.month.m${Number(month.slice(5))}`, label: text.monthName(month), onPress: () => onChooseMonth(month) }))

  return (
    <WhenScroll onBack={onBack}>
      <View style={styles.page}>
        <View style={styles.group}>
          <AppText variant="question" ref={headingRef}>
            {t('healthNumbers.when.year')}
          </AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('healthNumbers.when.year')}>
            <ChoiceColumns choices={years} columns={isLarge ? 2 : 3} />
          </View>
        </View>
        <View style={styles.group}>
          <AppText variant="question">{t('healthNumbers.when.month')}</AppText>
          {/* The room of all twelve: with fewer, the years jumped in the window that stands at the bottom. From 150% that is too tall. */}
          <ChoiceColumns choices={months} columns={monthColumns} roomFor={isLarge ? undefined : monthsInYear} placeTestID="healthNumbers.when.month.place" />
        </View>
      </View>
    </WhenScroll>
  )
}

const threeMonthsMaxFontScale = 1.15
const monthsInYear = 12

type ChoiceColumnsProps = {
  choices: readonly Choice[]
  columns: number
  // Keeps the rows of this many choices, also when there are fewer.
  roomFor?: number
  placeTestID?: string
}

const ChoiceColumns = ({ choices, columns, roomFor = 0, placeTestID }: ChoiceColumnsProps) => (
  <View style={styles.rows}>
    {Array.from({ length: Math.ceil(Math.max(choices.length, roomFor) / columns) }, (_row, row) => (
      <View key={row} style={styles.row}>
        {Array.from({ length: columns }, (_place, place) => {
          const choice = choices[row * columns + place]
          return (
            <View key={place} style={styles.place} testID={placeTestID}>
              {choice ? <ChoiceButton {...choice} /> : <ChoiceRoom />}
            </View>
          )
        })}
      </View>
    ))}
  </View>
)

// As high as a button with one line, with nothing to see, press or read.
const ChoiceRoom = () => (
  <View style={[styles.choice, selectionFrame(false, choicePadding), styles.unseen]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={styles.label}>
      {' '}
    </Text>
  </View>
)

// `isSelected` left out: a plain button, not one of a group with a marked one.
const ChoiceButton = ({ label, isSelected, onPress, testID }: Choice) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole={isSelected === undefined ? 'button' : 'radio'}
      accessibilityState={isSelected === undefined ? undefined : { selected: isSelected }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.choice,
        selectionFrame(isSelected === true, choicePadding),
        {
          borderColor: isSelected ? themeColors.accent : themeColors.border,
          backgroundColor: isSelected ? themeColors.selectedBackground : themeColors.card,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, isSelected && styles.labelSelected, { color: themeColors.text }]}>
        {label}
      </Text>
    </Pressable>
  )
}

const choicePadding = { horizontal: 4, vertical: spacing.item }

const styles = StyleSheet.create({
  unseen: {
    opacity: 0,
  },
  page: {
    gap: spacing.section,
    marginHorizontal: 4,
  },
  group: {
    gap: spacing.item,
  },
  rows: {
    gap: spacing.item,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  place: {
    flex: 1,
  },
  choice: {
    minHeight: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.answer,
  },
  label: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    textAlign: 'center',
  },
  labelSelected: {
    fontWeight: '600',
  },
})
