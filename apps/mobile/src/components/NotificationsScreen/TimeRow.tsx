import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewInstance } from 'react-native'
import { toMinutes, toTime } from '../../clockTimes'
import { checkInTimeStepMinutes } from '../../consts'
import { useReminderTime, useThemeColors } from '../../hooks'
import type { Notice } from '../../hooks'
import { CardRowButton, CardRowLine } from '../CardRow'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, SecondaryButton, SingleChoice, StatusMessage, Stepper, type ChoiceItem } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'

export type TimeRowProps = {
  // "HH:MM".
  time: string
  onChange: (time: string) => void
  // Minutes since midnight.
  range: { min: number; max: number }
  // The window's title: which reminder it is.
  heading: string
  // One tap to a usual time, above the stepper. Ticked only when it is the saved time.
  shortcuts?: readonly ChoiceItem<string>[]
  accessibilityLabel: string
  helper?: string
  // The last change that couldn't be saved.
  saveError: Notice | null
  testID: string
  // The stepper adds a segment of its own, and an ID has at most five.
  pickerTestID: string
}

// A reminder's time, and the window that changes it. Each step saves at once, like everything on this screen; the
// window only closes. How a time is picked is in here and nowhere else, so the phone's own time picker can replace it.
export const TimeRow = ({ time, onChange, range, heading, shortcuts, accessibilityLabel, helper, saveError, testID, pickerTestID }: TimeRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const formatTime = useReminderTime()
  const [isOpen, setIsOpen] = useState(false)
  const rowRef = useRef<ViewInstance | null>(null)
  const close = () => setIsOpen(false)
  return (
    <>
      <CardRowButton
        ref={rowRef}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={helper}
        onPress={() => setIsOpen(true)}
        testID={testID}
      >
        <CardRowLine
          label={t('settings.notifications.time')}
          state={<AppText variant="quiet">{formatTime(time)}</AppText>}
          end={<SmallIcon name="chevron-forward" size={24} color={themeColors.accent} />}
        />
        {helper ? (
          <AppText variant="secondary" testID={`${testID}Helper`}>
            {helper}
          </AppText>
        ) : null}
      </CardRowButton>
      <ConfirmDialog visible={isOpen} onCancel={close} returnFocusRef={rowRef} testID={`${testID}.window`}>
        <AppText variant="question">{heading}</AppText>
        {shortcuts ? <SingleChoice options={shortcuts} selected={time} onSelect={onChange} /> : null}
        <Stepper
          label={t('settings.notifications.time')}
          value={toMinutes(time)}
          onChange={(minutes) => onChange(toTime(minutes))}
          min={range.min}
          max={range.max}
          step={checkInTimeStepMinutes}
          start={toMinutes(time)}
          format={(minutes) => formatTime(toTime(minutes))}
          testID={pickerTestID}
        />
        {helper ? <AppText variant="secondary">{helper}</AppText> : null}
        {saveError ? <StatusMessage text={t('common.saveError')} notice={saveError} testID={`${testID}.saveError`} /> : null}
        <SecondaryButton label={t('common.done')} onPress={close} testID={`${testID}.done`} />
      </ConfirmDialog>
    </>
  )
}
