import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { weekdayName } from '../../clockTimes'
import { useCheckIn, useOnboarding, useReminderPermission, useReminderTime, useReviewDays } from '../../hooks'
import type { ReminderPermissionAccess } from '../../notificationServices'
import { canCalculateScore } from '../../onboardingFlow'
import { nextReviewWeekday, reviewWeekdayNumber } from '../../reviewDays'
import { MenuRow } from '../CardRow'

export type NotificationsRowProps = {
  access: ReminderPermissionAccess
  onOpen: () => void
}

// Me row 6 (notifications.md, NT7 1): what is on, in words. Its focus comes back here after the screen it opened.
export const NotificationsRow = ({ access, onOpen }: NotificationsRowProps) => {
  const { t, i18n } = useTranslation()
  const { answers, healthConsent } = useOnboarding()
  const { checkInDay } = useCheckIn()
  const { status: reviewDaysStatus, history } = useReviewDays()
  const formatTime = useReminderTime()
  const [focusCount, setFocusCount] = useState(0)
  const { permission } = useReminderPermission(access, focusCount)
  const rowRef = useRef<ViewInstance | null>(null)
  const isOpen = useRef(false)

  useFocusEffect(
    useCallback(() => {
      setFocusCount((count) => count + 1)
      if (!isOpen.current) return undefined
      isOpen.current = false
      const frame = focusOn(rowRef)
      return () => cancelAnimationFrame(frame)
    }, []),
  )

  const { checkInReminderOn, weeklyReviewReminderOn } = answers.reminders
  // The day of the next review: after a change that isn't always the day that counts today.
  const reviewDay = weekdayName(i18n.language, reviewWeekdayNumber(nextReviewWeekday(history, checkInDay)), 'long')
  // While the score is off or paused no review runs, so its day is left out (Dr. Fatima, 26 Dec 2026).
  const parts = [
    checkInReminderOn ? t('settings.notifications.summaryCheckIn', { time: formatTime(answers.rhythm.checkInTime) }) : null,
    weeklyReviewReminderOn && canCalculateScore(healthConsent) ? t('settings.notifications.summaryReview', { day: reviewDay }) : null,
  ].filter((part) => part !== null)
  // Until the review day is known the row says nothing: neither a wrong day nor that there is no review.
  const isDayUnknown = weeklyReviewReminderOn && canCalculateScore(healthConsent) && reviewDaysStatus !== 'ready'
  // A reminder that can't come is never named as if it could. Permission not read: nothing is known, so the settings show.
  const isOff = permission === 'blocked' || permission === 'canAsk' || parts.length === 0

  return (
    <MenuRow
      ref={rowRef}
      icon="notifications-outline"
      label={t('settings.notifications.title')}
      helper={isOff ? t('settings.notifications.summaryOff') : isDayUnknown ? undefined : parts.join(t('settings.notifications.summarySeparator'))}
      onPress={() => {
        isOpen.current = true
        onOpen()
      }}
      testID="tabs.me.notifications"
    />
  )
}
