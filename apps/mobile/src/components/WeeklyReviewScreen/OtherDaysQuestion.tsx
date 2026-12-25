import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { dateOf, emptyAnswers, isCardAnswered } from '../../checkInAnswers'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useCheckIn, useOnboarding, useThemeColors } from '../../hooks'
import { localeFor } from '../../locale'
import { DrinksCard, FoodCard } from '../CheckInCards'
import { AppText } from '../OnboardingParts'

export type OtherDaysQuestionProps = {
  // Fixed when the screen opens (newest first, at most 6), so a row doesn't vanish once it is filled in.
  days: readonly string[]
  isDrinker: boolean
}

const formatDay = (language: string, day: string) =>
  new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(day))

// 5.6 Fill in other days: one day open at a time, with the check-in's Food and Alcohol cards for that day. Answers
// save on tap to that day's check-in, with the check-in's rules; untouched questions stay unanswered.
export const OtherDaysQuestion = ({ days, isDrinker }: OtherDaysQuestionProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const checkIn = useCheckIn()
  const { services } = useOnboarding()
  const [openDay, setOpenDay] = useState<string | null>(null)
  const locale = localeFor(i18n.language, services.region)

  return (
    <>
      <AppText variant="question">{t('weeklyReview.q.missedDays')}</AppText>
      <AppText variant="secondary">{t('weeklyReview.otherDays.helper')}</AppText>
      {days.map((day, index) => {
        const answers = checkIn.answersFor(day) ?? emptyAnswers
        const isAdded = isCardAnswered('food', answers) || (isDrinker && isCardAnswered('drinks', answers))
        const label = formatDay(locale, day)
        const isOpen = openDay === day
        return (
          <View key={day} style={styles.day}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={t(isAdded ? 'weeklyReview.otherDays.rowAddedA11yLabel' : 'weeklyReview.otherDays.rowAddA11yLabel', { date: label })}
              onPress={() => setOpenDay(isOpen ? null : day)}
              testID={`weeklyReview.otherDays.day${index}`}
              style={({ pressed }) => [styles.row, { borderColor: themeColors.border, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.date, { color: themeColors.text }]}>
                {label}
              </Text>
              <View style={styles.action}>
                {isAdded ? <Ionicons name="checkmark-circle" size={20} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" /> : null}
                <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.actionText, { color: themeColors.accent }]}>
                  {t(isAdded ? 'weeklyReview.otherDays.added' : 'weeklyReview.otherDays.add')}
                </Text>
              </View>
            </Pressable>
            {isOpen ? (
              <View style={styles.open} testID="weeklyReview.otherDays.open">
                <FoodCard pastDay answers={answers} day={day} locale={locale} onAnswer={(change) => checkIn.answer(day, change)} onFinished={() => undefined} />
                {isDrinker ? (
                  <DrinksCard pastDay answers={answers} day={day} locale={locale} onAnswer={(change) => checkIn.answer(day, change)} onFinished={() => undefined} />
                ) : null}
              </View>
            ) : null}
          </View>
        )
      })}
    </>
  )
}

const styles = StyleSheet.create({
  day: {
    gap: spacing.item,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // A row that can wrap keeps its lines at the top of a taller box without this.
    alignContent: 'center',
    justifyContent: 'space-between',
    gap: spacing.item,
    borderWidth: 1,
    borderRadius: radius.answer,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
  },
  date: {
    flexShrink: 1,
    fontSize: typography.body,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginStart: 'auto',
  },
  actionText: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  open: {
    gap: spacing.card,
  },
})
