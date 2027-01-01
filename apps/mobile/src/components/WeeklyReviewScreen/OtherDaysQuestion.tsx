import { useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { dateOf, emptyAnswers, isCardAnswered, isFoodComplete, type AnswersChange, type AnswersPatch } from '../../checkInAnswers'
import { maxFontSizeMultiplier, minTapTarget, pillarLabelKeys, radius, spacing, typography } from '../../consts'
import { useCheckIn, useOnboarding, useScrollRowToTop, useThemeColors } from '../../hooks'
import { dateFormat, localeFor } from '../../locale'
import type { OtherDay } from '../../weeklyReview'
import { DrinksCard, FoodCard } from '../CheckInCards'
import { AppText } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'

export type OtherDaysQuestionProps = {
  // Fixed when the screen opens (newest first, at most 6), so a row doesn't vanish once it is filled in.
  days: readonly OtherDay[]
  onAnswer: (day: OtherDay, change: AnswersPatch | AnswersChange) => void
  // The page's scroll view.
  scrollRef: RefObject<ScrollViewInstance | null>
}

const formatDay = (locale: string, day: string) =>
  dateFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(day))

// 5.6 Fill in other days: one day open at a time, with the check-in's Food and Alcohol cards for that day. Answers
// save on tap to that day's check-in, with the check-in's rules; untouched questions stay unanswered. A day listed only for its
// drinks answer has the Alcohol card alone (RF-310).
export const OtherDaysQuestion = ({ days, onAnswer, scrollRef }: OtherDaysQuestionProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const checkIn = useCheckIn()
  const { services } = useOnboarding()
  const [openDay, setOpenDay] = useState<string | null>(null)
  const scrollRowToTop = useScrollRowToTop(scrollRef)
  const dayRefs = useRef(new Map<string, ViewInstance | null>())
  const dayToShow = useRef<string | null>(null)

  const toggle = (day: string, isOpen: boolean) => {
    dayToShow.current = isOpen ? null : day
    setOpenDay(isOpen ? null : day)
  }
  // The opened day has its new size, so the day that was open before has closed too: both change in one layout. Its row
  // comes to the top then, or closing a long day above it would leave the food question off the screen.
  const onDayLayout = (day: string) => {
    if (dayToShow.current !== day) return
    dayToShow.current = null
    void scrollRowToTop(dayRefs.current.get(day) ?? null)
  }
  const locale = localeFor(i18n.language, services.region)

  return (
    <>
      <AppText variant="question">{t('weeklyReview.q.missedDays')}</AppText>
      <AppText variant="secondary">{t('weeklyReview.otherDays.helper')}</AppText>
      {days.map((otherDay, index) => {
        const { day, asksFood } = otherDay
        const answers = checkIn.answersFor(day) ?? emptyAnswers
        // A day listed only for Alcohol keeps that question while the step is open, also if the answer to alcohol changes meanwhile
        // on another phone: the row never opens empty, and nothing moves.
        const asksDrinks = !asksFood || checkIn.asksDrinksOn(day)
        const isFoodAdded = isFoodComplete(answers)
        const isAlcoholAdded = isCardAnswered('drinks', answers)
        const label = formatDay(locale, day)
        const statusOf = (isDone: boolean) => t(isDone ? 'weeklyReview.otherDays.added' : 'weeklyReview.otherDays.add')
        // Two lines only while one of the two is still open (RF-203). Alcohol alone names itself, as food isn't asked.
        const isAdded = asksFood ? isFoodAdded : isAlcoholAdded
        const isSplit = asksFood ? asksDrinks && isFoodAdded !== isAlcoholAdded : !isAlcoholAdded
        const split = [
          ...(asksFood ? [{ area: t(pillarLabelKeys.food), isAdded: isFoodAdded }] : []),
          { area: t(pillarLabelKeys.alcohol), isAdded: isAlcoholAdded },
        ]
        const lines = isSplit ? split.map((part) => ({ text: `${part.area} · ${statusOf(part.isAdded)}`, isAdded: part.isAdded })) : [{ text: statusOf(isAdded), isAdded }]
        const spoken = isSplit
          ? [label, ...split.map((part) => `${part.area}, ${statusOf(part.isAdded)}`)].join('. ')
          : t(isAdded ? 'weeklyReview.otherDays.rowAddedA11yLabel' : 'weeklyReview.otherDays.rowAddA11yLabel', { date: label })
        const isOpen = openDay === day
        return (
          <View
            key={day}
            ref={(view) => {
              dayRefs.current.set(day, view)
            }}
            collapsable={false}
            onLayout={() => onDayLayout(day)}
            style={styles.day}
            testID={`weeklyReview.otherDays.group${index}`}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={spoken}
              onPress={() => toggle(day, isOpen)}
              testID={`weeklyReview.otherDays.day${index}`}
              style={({ pressed }) => [styles.row, { borderColor: themeColors.border, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.date, { color: themeColors.text }]}>
                {label}
              </Text>
              <View style={styles.actions}>
                {lines.map(({ text, isAdded: isLineAdded }) => (
                  <View key={text} style={styles.action}>
                    {isLineAdded ? <SmallIcon name="checkmark-circle" size={20} color={themeColors.accent} /> : null}
                    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.actionText, { color: themeColors.accent }]}>
                      {text}
                    </Text>
                  </View>
                ))}
              </View>
            </Pressable>
            {isOpen ? (
              <View style={styles.open} testID="weeklyReview.otherDays.open">
                {asksFood ? (
                  <FoodCard pastDay answers={answers} day={day} locale={locale} onAnswer={(change) => onAnswer(otherDay, change)} onFinished={() => undefined} />
                ) : null}
                {asksDrinks ? (
                  <DrinksCard pastDay answers={answers} day={day} locale={locale} onAnswer={(change) => onAnswer(otherDay, change)} onFinished={() => undefined} />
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
  actions: {
    flexShrink: 1,
    alignItems: 'flex-end',
    gap: 4,
    marginStart: 'auto',
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: '600',
  },
  open: {
    gap: spacing.card,
  },
})
