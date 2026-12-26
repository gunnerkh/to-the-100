import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  checkInTimeStepMinutes,
  deletingLineDelayMs,
  eveningCheckInTime,
  morningCheckInTime,
  reviewDayOptions,
} from '../../consts'
import { useDelayedFlag, useFinishOnboarding, useOnboarding, useOnboardingNavigation, useOptionalAppLock } from '../../hooks'
import { clockTimeFormat, localeFor } from '../../locale'
import type { RhythmAnswers } from '../../onboardingAnswers'
import { skipStep } from '../../onboardingFlow'
import { AppText, LoadingLine, OnboardingScreen, PrimaryButton, SingleChoice, Stepper, ToggleRow } from '../OnboardingParts'
import { FinishFailedScreen } from './FinishFailedScreen'

type TimeChoice = 'morning' | 'evening' | 'custom'

const minutesPerDay = 24 * 60

export const toMinutes = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export const toTime = (minutes: number): string => {
  const wrapped = ((minutes % minutesPerDay) + minutesPerDay) % minutesPerDay
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
}

const timeChoiceFor = (time: string): TimeChoice => {
  if (time === morningCheckInTime) return 'morning'
  if (time === eveningCheckInTime) return 'evening'
  return 'custom'
}

// A Sunday, so `weekday` 0-6 maps to a real date for Intl weekday names.
const referenceSunday = new Date(2026, 0, 4)

const weekdayName = (language: string, weekday: number, style: 'short' | 'long') =>
  new Intl.DateTimeFormat(language, { weekday: style }).format(
    new Date(referenceSunday.getFullYear(), referenceSunday.getMonth(), referenceSunday.getDate() + weekday),
  )

// Screen 9a: check-in time, weekly review day, app lock, then the notification permission.
// App lock is the real setting (F15, PD5): the toggle asks for the phone's authentication like the one in Me. The
// answer is kept too. The check-in time and review day drive the local reminders (ReminderSync).
// Someone who is surely signed in skips "Save your score": setup finishes here (Dr. Fatima, RF-210 ruling 5).
export const RhythmStep = () => {
  const { t, i18n } = useTranslation()
  const { answers, services, update } = useOnboarding()
  const { goNext } = useOnboardingNavigation('rhythm')
  const { isBusy, changeBusy, finish, signedInFinishError } = useFinishOnboarding()
  const showsFinishing = useDelayedFlag(isBusy, deletingLineDelayMs)
  const isLeaving = useRef(false)
  const { rhythm } = answers
  const appLock = useOptionalAppLock()
  const [needsScreenLock, setNeedsScreenLock] = useState(false)
  const [isPickingTime, setIsPickingTime] = useState(timeChoiceFor(rhythm.checkInTime) === 'custom')
  const timeChoice = isPickingTime ? 'custom' : timeChoiceFor(rhythm.checkInTime)
  // RF-108: the times follow the phone's region ("08:00" on a GB phone, "8:00 AM" on a US one).
  const timeFormat = clockTimeFormat(localeFor(i18n.language, services.region))
  const formatTime = (time: string) => {
    const minutes = toMinutes(time)
    return timeFormat.format(new Date(2026, 0, 4, Math.floor(minutes / 60), minutes % 60))
  }

  const set = (change: Partial<RhythmAnswers>) =>
    update((current) => ({ ...current, rhythm: { ...current.rhythm, ...change } }))

  // Cancelled or no screen lock: the toggle stays as it was. Without the provider (component tests) it is a choice only.
  const changeAppLock = async (appLockOn: boolean) => {
    if (!appLock) {
      set({ appLock: appLockOn })
      return
    }
    const result = await appLock.setEnabled(appLockOn, t('me.privacy.appLock.row'))
    setNeedsScreenLock(result === 'needsScreenLock')
    if (result === 'changed') set({ appLock: appLockOn })
  }

  const chooseTime = (choice: TimeChoice) => {
    setIsPickingTime(choice === 'custom')
    if (choice === 'morning') set({ checkInTime: morningCheckInTime })
    if (choice === 'evening') set({ checkInTime: eveningCheckInTime })
  }

  const finishSignedIn = async () => {
    changeBusy(true)
    await finish({ isSignedIn: true })
    changeBusy(false)
  }

  // Not known to be signed in: the next step asks.
  const leave = async () => {
    if (isLeaving.current) return
    isLeaving.current = true
    // From here, not from the answer: Back during the check would be followed by the next step or the finish.
    changeBusy(true)
    if (await services.isSignedIn().catch(() => false)) {
      await finishSignedIn()
    } else {
      changeBusy(false)
      goNext()
    }
    isLeaving.current = false
  }

  const onContinue = async () => {
    // The system dialog appears right after the primer line, which stays on screen above the button.
    await services.requestNotificationPermission()
    await leave()
  }

  const onSkip = () => {
    update((current) => skipStep(current, 'rhythm'))
    void leave()
  }

  if (signedInFinishError) return <FinishFailedScreen notice={signedInFinishError} isBusy={isBusy} onTryAgain={() => void finishSignedIn()} />

  return (
    <OnboardingScreen
      step="rhythm"
      testID="onboarding.rhythm"
      title={t('onboarding.rhythm.title')}
      onSkip={onSkip}
      isBusy={isBusy}
      // While setup finishes, a failure is `FinishFailedScreen`'s to say.
      saveErrorReading={isBusy ? 'wait' : 'now'}
      footer={
        <>
          {showsFinishing ? <LoadingLine testID="onboarding.rhythm.busy" /> : null}
          <PrimaryButton label={t('common.continue')} onPress={() => void onContinue()} testID="onboarding.rhythm.continue" isBusy={isBusy} />
        </>
      }
    >
      <SingleChoice
        question={t('onboarding.rhythm.checkInTime')}
        options={[
          {
            value: 'morning',
            label: t('onboarding.rhythm.morning', { time: formatTime(morningCheckInTime) }),
            testID: 'onboarding.rhythm.checkInTime.morning',
          },
          {
            value: 'evening',
            label: t('onboarding.rhythm.evening', { time: formatTime(eveningCheckInTime) }),
            testID: 'onboarding.rhythm.checkInTime.evening',
          },
          { value: 'custom', label: t('common.pickTime'), testID: 'onboarding.rhythm.checkInTime.custom' },
        ]}
        selected={timeChoice}
        onSelect={chooseTime}
      />
      {timeChoice === 'custom' ? (
        <Stepper
          label={t('onboarding.rhythm.pickedTimeLabel')}
          testID="onboarding.rhythm.checkInTime.picker"
          value={toMinutes(rhythm.checkInTime)}
          onChange={(minutes) => set({ checkInTime: toTime(minutes) })}
          min={0}
          max={minutesPerDay - checkInTimeStepMinutes}
          step={checkInTimeStepMinutes}
          start={toMinutes(rhythm.checkInTime)}
          format={(minutes) => formatTime(toTime(minutes))}
        />
      ) : null}
      <SingleChoice
        question={t('onboarding.rhythm.reviewDay')}
        options={reviewDayOptions.map((option) => ({
          value: option.value,
          label: weekdayName(i18n.language, option.weekday, 'short'),
          testID: `onboarding.rhythm.reviewDay.${option.value}`,
          // Screen readers hear the full day name ("Sunday"), wireframe O9a.
          accessibilityLabel: weekdayName(i18n.language, option.weekday, 'long'),
        }))}
        selected={rhythm.reviewDay}
        onSelect={(reviewDay) => set({ reviewDay })}
        layout="chip"
      />
      <ToggleRow label={t('onboarding.rhythm.lockApp')} value={rhythm.appLock} onChange={(appLockOn) => void changeAppLock(appLockOn)}
        testID="onboarding.rhythm.appLock"
      />
      {needsScreenLock ? <AppText testID="onboarding.rhythm.appLock.needsScreenLock">{t('appLock.needsScreenLock')}</AppText> : null}
      <AppText>{t('onboarding.rhythm.notificationsPrimer')}</AppText>
    </OnboardingScreen>
  )
}
