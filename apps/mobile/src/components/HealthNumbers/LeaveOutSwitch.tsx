import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import type { useMessageInView } from '../../hooks'
import { AppText, StatusMessage, ToggleRow } from '../OnboardingParts'
import type { LeaveOutChoice } from './hooks'

export type LeaveOutSwitchProps = {
  choice: LeaveOutChoice
  // The switch is last on the page, so its message can come below the visible part.
  messagePlace: ReturnType<typeof useMessageInView>['place']
}

/** Slot J of the blood sugar entry (health-numbers 5.2): saves at once, whatever happens to the reading being typed. */
export const LeaveOutSwitch = ({ choice: { isOn, saveError, change }, messagePlace }: LeaveOutSwitchProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.group}>
      <ToggleRow label={t('healthNumbers.sugar.leaveOut')} value={isOn} onChange={change} testID="healthNumbers.add.sugarLeaveOut" />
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
