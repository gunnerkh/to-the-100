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
          <ChoiceColumns choices={months} columns={monthColumns} />
        </View>
      </View>
    </WhenScroll>
  )
}

const threeMonthsMaxFontScale = 1.15

const ChoiceColumns = ({ choices, columns }: { choices: readonly Choice[]; columns: number }) => (
  <View style={styles.rows}>
    {Array.from({ length: Math.ceil(choices.length / columns) }, (_row, row) => (
      <View key={row} style={styles.row}>
        {Array.from({ length: columns }, (_place, place) => {
          const choice = choices[row * columns + place]
          return (
            <View key={place} style={styles.place}>
              {choice ? <ChoiceButton {...choice} /> : null}
            </View>
          )
        })}
      </View>
    ))}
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
        selectionFrame(isSelected === true, { horizontal: 4, vertical: spacing.item }),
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

const styles = StyleSheet.create({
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
