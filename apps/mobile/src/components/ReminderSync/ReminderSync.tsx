import { syncReminders, type LocalNotifier } from '@tothe100/platform-notifications'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppState } from 'react-native'
import { useCheckIn, useOnboarding, useOptionalWeeklyReview, useReviewDays } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { reminderSettingsFor, reminderStateFor, reminderSyncKey, type ReminderInputs } from '../../reminders'

export type ReminderSyncProps = {
  notifier: LocalNotifier
  /** The phone's time zone now; read on every render, so a change reschedules at the same clock time (NT1). */
  timeZone?: () => string
  /** While a wipe runs and after it failed: a reminder planned now would reach the next person (RF-145). */
  isStopped?: () => boolean
}

const phoneTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * Keeps the waiting local reminders in line with the app (stories NT1-NT5; platform-notifications README). Renders
 * nothing. Syncs on start, when the app comes to the foreground, and whenever what decides the reminders changes: a
 * check-in done, a weekly review saved, the reminder settings or review day, the score consent, the app language or the
 * time zone. Before onboarding is done (and right after a wipe) it plans nothing, so nothing waits. Waits for the
 * stores to load, so a half-loaded state never cancels a reminder by mistake; while
 * the review days can't be read, the waiting reminders stay as they are. Failures are quiet: reminders are a help,
 * not a requirement, and the next sync tries again.
 */
export const ReminderSync = ({ notifier, timeZone = phoneTimeZone, isStopped = () => false }: ReminderSyncProps) => {
  const { i18n } = useTranslation()
  const { status, completed, completedAt, answers, healthConsent, services } = useOnboarding()
  const checkIn = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const { status: reviewDaysStatus, history: reviewDayHistory } = useReviewDays()
  const [foregroundCount, setForegroundCount] = useState(0)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const lastAsked = useRef(0)

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegroundCount((count) => count + 1)
    })
    return () => subscription.remove()
  }, [])

  const isLoading = status !== 'ready' || (completed && (checkIn.status === 'loading' || weekly?.status === 'loading' || reviewDaysStatus !== 'ready'))
  const inputs: ReminderInputs = {
    now: services.now(),
    onboardingCompletedAt: completed ? completedAt : null,
    rhythm: answers.rhythm,
    reminders: answers.reminders,
    reviewDayHistory,
    hasScoreConsent: canCalculateScore(healthConsent),
    checkInDay: checkIn.checkInDay,
    isCheckInDone: checkIn.isDone,
    savedReviewWeekStarts: weekly?.status === 'ready' ? weekly.data.weeks.filter((week) => week.completedAt).map((week) => week.weekStart) : [],
  }
  const key = reminderSyncKey(inputs, { language: i18n.language, timeZone: timeZone() })
  const inputsRef = useRef(inputs)
  inputsRef.current = inputs
  const stoppedRef = useRef(isStopped)
  stoppedRef.current = isStopped

  useEffect(() => {
    if (isLoading) return
    // One sync at a time, with the inputs as they are when it runs. A newer one makes a waiting one unnecessary: each tap
    // on a time's plus or minus asks for one.
    lastAsked.current += 1
    const asked = lastAsked.current
    queue.current = queue.current
      .then(() => {
        if (stoppedRef.current() || asked !== lastAsked.current) return undefined
        const current = { ...inputsRef.current, now: services.now() }
        return syncReminders(notifier, reminderSettingsFor(current), reminderStateFor(current))
      })
      .then(
        () => undefined,
        () => undefined,
      )
  }, [isLoading, key, foregroundCount, notifier, services])

  return null
}
