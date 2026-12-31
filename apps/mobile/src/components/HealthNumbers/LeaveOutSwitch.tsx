import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useBloodSugarChoice, type useMessageInView, type SaveBloodSugarChoice } from '../../hooks'
import { AppText, StatusMessage, ToggleRow } from '../OnboardingParts'

export type LeaveOutSwitchProps = {
  // As read with the entry's preferences, for as long as the app's saved readings aren't read.
  unreadIsLeftOut: boolean
  onLeaveOut: SaveBloodSugarChoice
  // The switch is last on the page, so its message can come below the visible part.
  messagePlace: ReturnType<typeof useMessageInView>['place']
}

/** Slot J of the blood sugar entry (health-numbers 5.2): saves at once, whatever happens to the reading being typed. */
export const LeaveOutSwitch = ({ unreadIsLeftOut, onLeaveOut, messagePlace }: LeaveOutSwitchProps) => {
  const { t } = useTranslation()
  const { isLeftOut, saveError, choose } = useBloodSugarChoice(onLeaveOut, unreadIsLeftOut)
  // Shown while it is saved: a switch that waits jumps back under the finger.
  const [pending, setPending] = useState<boolean | null>(null)
  const change = async (value: boolean) => {
    setPending(value)
    await choose(value)
    setPending((current) => (current === value ? null : current))
  }
  return (
    <View style={styles.group}>
      <ToggleRow label={t('healthNumbers.sugar.leaveOut')} value={pending ?? isLeftOut} onChange={(value) => void change(value)} testID="healthNumbers.add.sugarLeaveOut" />
      <AppText variant="secondary">{t('healthNumbers.sugar.leaveOutHelper')}</AppText>
      {saveError ? (
        <View {...messagePlace} testID="healthNumbers.add.sugarLeaveOut.messagePlace">
          <StatusMessage text={t('healthNumbers.saveError')} notice={saveError} testID="healthNumbers.add.state.leaveOutError" />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
