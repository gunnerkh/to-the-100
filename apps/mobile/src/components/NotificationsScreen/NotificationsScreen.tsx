import { quietHours } from '@tothe100/platform-notifications'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { toTime, weekdayTitle } from '../../clockTimes'
import { checkInTimeRange, eveningCheckInTime, morningCheckInTime, reviewTimeRange, spacing } from '../../consts'
import { newNotice, useCheckIn, useLeaveOnce, useOnboarding, useReminderPermission, useReminderTime, useReviewDays, useThemeColors, type Notice } from '../../hooks'
import { keepReminderWordWhole } from '../../japaneseBreaks'
import { localeFor } from '../../locale'
import type { ReminderPermissionAccess } from '../../notificationServices'
import type { ReminderChoices, ReviewDay } from '../../onboardingAnswers'
import { onboardingCheckInDay } from '../../onboardingCheckIn'
import { canCalculateScore } from '../../onboardingFlow'
import { quitDateLabel } from '../../quitPlan'
import { chosenReviewDay, delayedReviewDay, reviewDayEntryFor, reviewWeekdayNumber } from '../../reviewDays'
import { CardRowLine } from '../CardRow'
import { AppText, DividedCard, StatusMessage, TextLink, ToggleRow } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { PermissionCard } from './PermissionCard'
import { ReviewDayChoice } from './ReviewDayChoice'
import { TimeRow } from './TimeRow'

export type NotificationsScreenProps = {
  access: ReminderPermissionAccess
  onDone: () => void
}

// Me → Notifications (notifications.md, NT7). Every change saves at once, and `ReminderSync` plans the reminders again.
// Turning a reminder off keeps its time, and changing the time doesn't turn it on.
export const NotificationsScreen = ({ access, onDone }: NotificationsScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const { answers, completedAt, healthConsent, pauseReason, saveErrorNotice, services, update } = useOnboarding()
  const { checkInDay } = useCheckIn()
  const { status: reviewDaysStatus, history, change, retry: retryReviewDays } = useReviewDays()
  const { permission, request } = useReminderPermission(access)
  const formatTime = useReminderTime()
  const titleRef = useRef<ComponentRef<typeof Text>>(null)
  const blockedTitleRef = useRef<ComponentRef<typeof Text>>(null)
  // A failure from another screen isn't about anything here.
  const noticeAtOpen = useRef(saveErrorNotice)
  const [dayError, setDayError] = useState<Notice | null>(null)
  const saveError = saveErrorNotice === noticeAtOpen.current ? null : saveErrorNotice

  const { reminders, rhythm } = answers
  const setReminders = (changed: Partial<ReminderChoices>) => update((current) => ({ ...current, reminders: { ...current.reminders, ...changed } }))

  // After "Turn on" that button is gone, and the focus with it: it goes to the new card's title, or the screen's when
  // there is no card. Here and not after `request`, so that it also works when the return to the app read the answer.
  const isAnswerAwaited = useRef(false)
  useEffect(() => {
    if (!isAnswerAwaited.current || (permission !== 'allowed' && permission !== 'blocked')) return undefined
    isAnswerAwaited.current = false
    const frame = focusOn(permission === 'blocked' ? blockedTitleRef : titleRef)
    return () => cancelAnimationFrame(frame)
  }, [permission])
  const turnOn = async () => {
    isAnswerAwaited.current = true
    const answer = await request()
    // The phone can still ask: the card stays as it is.
    if (answer === 'canAsk') isAnswerAwaited.current = false
  }

  const chosenDay = chosenReviewDay(history)
  const chooseDay = async (day: ReviewDay) => {
    if (!change || day === chosenDay) return
    setDayError(null)
    const isSaved = await change(reviewDayEntryFor(history, checkInDay, day)).catch(() => false)
    if (!isSaved) setDayError(newNotice())
  }
  const onboardingDay = completedAt ? onboardingCheckInDay({ completedAt, now: services.now() }) : null
  const nextReview = delayedReviewDay(history, checkInDay, onboardingDay)

  const quietTimes = { from: formatTime(quietHours.start), to: formatTime(quietHours.end) }
  // The last time the picker offers, not the start of quiet hours: a plus button that stops before the line says it does
  // would look broken.
  const reviewTimes = { from: formatTime(toTime(reviewTimeRange.min)), to: formatTime(toTime(reviewTimeRange.max)) }
  const checkInShortcuts = [
    { value: morningCheckInTime, label: t('onboarding.rhythm.morning', { time: formatTime(morningCheckInTime) }), testID: 'me.notifications.checkIn.time.morning' },
    { value: eveningCheckInTime, label: t('onboarding.rhythm.evening', { time: formatTime(eveningCheckInTime) }), testID: 'me.notifications.checkIn.time.evening' },
  ]

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.notifications" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={() => leave(onDone)} testID="me.notifications.back" markerTestID={permission === 'allowed' ? 'me.notifications.state.allowed' : undefined}>
          <AppText variant="title" ref={titleRef} testID="me.notifications.title">
            {t('settings.notifications.title')}
          </AppText>
        </TopBar>
        {permission === 'canAsk' || permission === 'blocked' ? (
          <PermissionCard permission={permission} titleRef={blockedTitleRef} onTurnOn={turnOn} onOpenSettings={access.openSettings} />
        ) : null}
        {saveError ? <StatusMessage text={t('common.saveError')} notice={saveError} testID="me.notifications.saveError" /> : null}

        <View style={styles.section}>
          <AppText variant="question">{t('settings.notifications.checkIn.heading')}</AppText>
          <DividedCard>
            <ToggleRow
              label={t('settings.notifications.checkIn.switch')}
              drawnLabel={keepReminderWordWhole(t('settings.notifications.checkIn.switch'))}
              value={reminders.checkInReminderOn}
              onChange={(checkInReminderOn) => setReminders({ checkInReminderOn })}
              testID="me.notifications.checkIn.switch"
            />
            <TimeRow
              time={rhythm.checkInTime}
              onChange={(checkInTime) => update((current) => ({ ...current, rhythm: { ...current.rhythm, checkInTime } }))}
              range={checkInTimeRange}
              heading={t('settings.notifications.checkIn.heading')}
              shortcuts={checkInShortcuts}
              accessibilityLabel={t('settings.notifications.checkIn.timeA11y', { time: formatTime(rhythm.checkInTime) })}
              saveError={saveError}
              testID="me.notifications.checkIn.time"
              pickerTestID="me.notifications.checkIn.picker"
            />
          </DividedCard>
        </View>

        <View style={styles.section}>
          <AppText variant="question">{t('settings.notifications.review.heading')}</AppText>
          {canCalculateScore(healthConsent) ? (
            <DividedCard>
              {reviewDaysStatus === 'loading' ? (
                <View style={styles.dayState} accessible testID="me.notifications.review.day.loading">
                  <AppText>{t('settings.notifications.review.day')}</AppText>
                  <AppText variant="quiet">{t('common.loading')}</AppText>
                </View>
              ) : reviewDaysStatus === 'error' ? (
                <View style={styles.dayState} testID="me.notifications.review.day.error">
                  {/* One stop for a screen reader: which setting, and what is wrong. */}
                  <View style={styles.dayErrorText} accessible testID="me.notifications.review.day.errorText">
                    <AppText>{t('settings.notifications.review.day')}</AppText>
                    <AppText>{t('me.privacy.loadError')}</AppText>
                  </View>
                  <TextLink isFlush label={t('common.tryAgain')} onPress={retryReviewDays} testID="me.notifications.review.day.tryAgain" />
                </View>
              ) : change ? (
                <View>
                  <ReviewDayChoice selected={chosenDay} onSelect={(day) => void chooseDay(day)} />
                  {nextReview ? (
                    <View style={styles.underRow}>
                      <AppText variant="secondary" testID="me.notifications.review.nextOn">
                        {t('settings.notifications.review.nextOn', { date: quitDateLabel(nextReview, localeFor(i18n.language, services.region)) })}
                      </AppText>
                    </View>
                  ) : null}
                  {dayError ? (
                    <View style={styles.underRow}>
                      <StatusMessage text={t('common.saveError')} notice={dayError} testID="me.notifications.review.day.saveError" />
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.plainRow} accessible testID="me.notifications.review.day">
                  <CardRowLine
                    label={t('settings.notifications.review.day')}
                    state={<AppText variant="quiet">{weekdayTitle(i18n.language, reviewWeekdayNumber(chosenDay))}</AppText>}
                  />
                </View>
              )}
              <ToggleRow
                label={t('settings.notifications.review.switch')}
                drawnLabel={keepReminderWordWhole(t('settings.notifications.review.switch'))}
                value={reminders.weeklyReviewReminderOn}
                onChange={(weeklyReviewReminderOn) => setReminders({ weeklyReviewReminderOn })}
                testID="me.notifications.review.switch"
              />
              <TimeRow
                time={reminders.weeklyReviewTime}
                onChange={(weeklyReviewTime) => setReminders({ weeklyReviewTime })}
                range={reviewTimeRange}
                heading={t('settings.notifications.review.heading')}
                accessibilityLabel={t('settings.notifications.review.timeA11y', { time: formatTime(reminders.weeklyReviewTime) })}
                helper={t('settings.notifications.review.timeHelper', reviewTimes)}
                saveError={saveError}
                testID="me.notifications.review.time"
                pickerTestID="me.notifications.review.picker"
              />
            </DividedCard>
          ) : (
            <DividedCard>
              <View style={styles.plainRow}>
                {pauseReason ? (
                  <AppText testID="me.notifications.review.scorePaused">{t('settings.notifications.review.scorePaused')}</AppText>
                ) : (
                  <AppText testID="me.notifications.review.scoreOff">{t('settings.notifications.review.scoreOff')}</AppText>
                )}
              </View>
            </DividedCard>
          )}
          <AppText variant="secondary" testID="me.notifications.quietHours">
            {t('settings.notifications.quietHours', quietTimes)}
          </AppText>
        </View>

        <DividedCard>
          <View style={styles.details}>
            <ToggleRow
              label={t('settings.notifications.showDetails')}
              value={reminders.notificationDetails}
              onChange={(notificationDetails) => setReminders({ notificationDetails })}
              testID="me.notifications.details"
            />
            <AppText variant="secondary">{t('settings.notifications.detailsHelper')}</AppText>
          </View>
        </DividedCard>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.section,
  },
  section: {
    gap: spacing.cardGap,
  },
  plainRow: {
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: spacing.item,
  },
  // The label stands where it does above the days (`ReviewDayChoice`), so it doesn't move when they come.
  dayState: {
    alignItems: 'flex-start',
    gap: spacing.item,
    paddingVertical: spacing.cardGap,
  },
  dayErrorText: {
    gap: spacing.item,
  },
  underRow: {
    paddingBottom: spacing.cardGap,
  },
  details: {
    paddingVertical: spacing.item,
  },
})
