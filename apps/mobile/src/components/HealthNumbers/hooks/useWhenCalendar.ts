import { useState } from 'react'
import { monthOf, yearOf, yearsBefore, type MonthRange } from '../../../calendar'
import { addDays } from '../../../checkInAnswers'
import { readingYearsBack } from '../../../consts'

export type WhenPage = 'choices' | 'calendar' | 'months'

type WhenCalendarOptions = {
  isOpen: boolean
  // Days as "YYYY-MM-DD".
  today: string
  day: string | null
  savedDay?: string
}

const earliest = (days: readonly string[]): string => days.reduce((first, day) => (day < first ? day : first))

/** The pages of the date window and what the calendar shows. Every opening starts at Today · Yesterday · Another day. */
export const useWhenCalendar = ({ isOpen, today, day, savedDay }: WhenCalendarOptions) => {
  const [page, setPage] = useState<WhenPage>('choices')
  // Null until a tap: the calendar then follows the date it opened with, also over midnight.
  const [pickedDay, setPickedDay] = useState<string | null>(null)
  const [month, setMonth] = useState<string | null>(null)
  const [year, setYear] = useState<number | null>(null)
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    setPage('choices')
  }

  // After a wrong tap on Today or Yesterday, the older saved date is still one tap away.
  const isRecent = day === null || day >= addDays(today, -1)
  const startDay = isRecent && savedDay !== undefined ? savedDay : (day ?? today)
  // Over midnight the first day moves on; the saved and the tapped date stay in the calendar.
  const range: MonthRange = {
    firstDay: earliest([yearsBefore(today, readingYearsBack), startDay, savedDay ?? today, pickedDay ?? today]),
    lastDay: today,
  }
  // A clock set back can leave a date after today, and no such day is drawn.
  const chosenDay = earliest([pickedDay ?? startDay, today])
  const shownMonth = earliest([month ?? monthOf(chosenDay), monthOf(today)])

  return {
    page,
    range,
    chosenDay,
    shownMonth,
    // Until another month is shown.
    isJustOpened: month === null,
    shownYear: year ?? yearOf(shownMonth),
    openCalendar: () => {
      setPickedDay(null)
      setMonth(null)
      setPage('calendar')
    },
    chooseDay: setPickedDay,
    showMonth: setMonth,
    openMonths: () => {
      setMonth(shownMonth)
      setYear(null)
      setPage('months')
    },
    chooseYear: setYear,
    chooseMonth: (chosenMonth: string) => {
      setMonth(chosenMonth)
      setPage('calendar')
    },
    goBack: () => setPage(page === 'months' ? 'calendar' : 'choices'),
  }
}
