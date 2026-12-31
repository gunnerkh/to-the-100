import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusRef, type FocusTarget } from '../../accessibilityFocus'
import { addMonths, firstWeekdayFor, isMonthIn } from '../../calendar'
import { addDays } from '../../checkInAnswers'
import { radius } from '../../consts'
import { useThemeColors } from '../../hooks'
import { localeFor } from '../../locale'
import { mediumDate } from '../AreaDetailScreen/areaFormat'
import { AppModal } from '../AppModal'
import { AppText, PrimaryButton, SingleChoice } from '../OnboardingParts'
import { CalendarMonth } from './CalendarMonth'
import { createCalendarText } from './calendarText'
import { useWhenCalendar } from './hooks'
import { MonthPicker } from './MonthPicker'
import { WhenScroll } from './WhenScroll'

export type WhenSheetProps = {
  visible: boolean
  // Days as "YYYY-MM-DD".
  today: string
  day: string | null
  // The date of the saved reading that is being changed: the calendar opens on it.
  savedDay?: string
  language: string
  region: string | null
  onChoose: (day: string) => void
  onDone: () => void
  // The date link.
  returnFocusRef: FocusRef
}

type WhenChoice = 'today' | 'yesterday' | 'otherDay'

// The date window (design 4.6): Today, Yesterday or Another day, which opens our own calendar in the same window. No time:
// it isn't stored (Q-H1).
export const WhenSheet = ({ visible, today, day, savedDay, language, region, onChoose, onDone, returnFocusRef }: WhenSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const calendar = useWhenCalendar({ isOpen: visible, today, day, savedDay })
  const { page, range, shownMonth } = calendar
  const text = useMemo(() => createCalendarText(language, region), [language, region])
  const headingRef = useRef<FocusTarget>(null)
  const setHeading = (view: FocusTarget) => void (headingRef.current = view)
  const monthRef = useRef<ViewInstance | null>(null)

  // Another page: the screen reader starts at its title, and after the months at the month name that opened them.
  const lastPage = useRef(page)
  useEffect(() => {
    const cameFrom = lastPage.current
    lastPage.current = page
    if (!visible || cameFrom === page) return undefined
    const frame = focusOn(cameFrom === 'months' ? monthRef : headingRef)
    return () => cancelAnimationFrame(frame)
  }, [page, visible])

  const showMonth = (month: string) => {
    calendar.showMonth(month)
    const isArrowGone = !isMonthIn(addMonths(month, month > shownMonth ? 1 : -1), range)
    // The month name reads the new month itself.
    if (isArrowGone) focusOn(monthRef)
    else AccessibilityInfo.announceForAccessibility(text.monthAndYear(month))
  }

  const yesterday = addDays(today, -1)
  const choiceOf = (value: string): WhenChoice => {
    if (value === today) return 'today'
    return value === yesterday ? 'yesterday' : 'otherDay'
  }
  const selected = day === null ? null : choiceOf(day)
  const choose = (choice: WhenChoice) => {
    if (choice === 'otherDay') calendar.openCalendar()
    else onChoose(choice === 'today' ? today : yesterday)
  }
  const finishCalendar = () => {
    onChoose(calendar.chosenDay)
    onDone()
  }

  const title = (
    <AppText variant="question" ref={setHeading}>
      {t('healthNumbers.entry.date')}
    </AppText>
  )

  return (
    <AppModal visible={visible} onRequestClose={page === 'choices' ? onDone : calendar.goBack} returnFocusRef={returnFocusRef} style={{ paddingTop: insets.top }}>
      <View testID="healthNumbers.when.sheet" style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]}>
        {page === 'choices' ? (
          <WhenScroll>
            {title}
            <SingleChoice<WhenChoice>
              options={[
                { value: 'today', label: t('common.today'), testID: 'healthNumbers.when.option.today' },
                { value: 'yesterday', label: t('common.yesterday'), testID: 'healthNumbers.when.option.yesterday' },
                {
                  value: 'otherDay',
                  label: t('healthNumbers.when.otherDay'),
                  detail: day !== null && selected === 'otherDay' ? mediumDate(day, language, localeFor(language, region)) : undefined,
                  testID: 'healthNumbers.when.option.otherDay',
                },
              ]}
              selected={selected}
              onSelect={choose}
            />
            <PrimaryButton label={t('common.done')} onPress={onDone} testID="healthNumbers.when.done" />
          </WhenScroll>
        ) : null}
        {page === 'calendar' ? (
          <CalendarMonth
            title={title}
            month={shownMonth}
            chosenDay={calendar.chosenDay}
            range={range}
            firstWeekday={firstWeekdayFor(language, region)}
            text={text}
            isJustOpened={calendar.isJustOpened}
            onBack={calendar.goBack}
            onChooseDay={calendar.chooseDay}
            onShowMonth={showMonth}
            onOpenMonths={calendar.openMonths}
            onDone={finishCalendar}
            monthRef={monthRef}
          />
        ) : null}
        {page === 'months' ? (
          <MonthPicker
            year={calendar.shownYear}
            range={range}
            text={text}
            onBack={calendar.goBack}
            onChooseYear={calendar.chooseYear}
            onChooseMonth={calendar.chooseMonth}
            headingRef={setHeading}
          />
        ) : null}
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  // Shrinks to the room there is; the page inside then scrolls. No border at the sides: it would take room from the days.
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
})
