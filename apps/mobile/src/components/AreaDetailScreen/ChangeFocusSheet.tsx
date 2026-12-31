import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import type { FocusRef } from '../../accessibilityFocus'
import { useThemeColors } from '../../hooks'
import { AppModal } from '../AppModal'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'

export type ChangeFocusSheetProps = {
  visible: boolean
  // Next week's focus is saved already, so the new one replaces that and starts tomorrow.
  isForNextWeek: boolean
  currentAction: string
  onConfirm: () => void
  onKeep: () => void
  // "Make it my focus".
  returnFocusRef: FocusRef
}

// Section 13: a focus exists for the week being chosen for. Close is "keep". No slide, so nothing to reduce for reduced motion.
export const ChangeFocusSheet = ({ visible, isForNextWeek, currentAction, onConfirm, onKeep, returnFocusRef }: ChangeFocusSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <AppModal visible={visible} onRequestClose={onKeep} returnFocusRef={returnFocusRef}>
      <View testID="area.changeFocus" style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]}>
        <View style={styles.close}>
          <TextLink label={t('common.close')} onPress={onKeep} testID="area.changeFocus.close" />
        </View>
        <AppText variant="question">{t(isForNextWeek ? 'weeklyReview.focus.changeTitleNext' : 'pillar.changeFocus.title')}</AppText>
        <AppText>{isForNextWeek ? t('weeklyReview.focus.changeHelperTomorrow') : t('pillar.changeFocus.body', { currentAction })}</AppText>
        <PrimaryButton label={t('pillar.changeFocus.confirm')} onPress={onConfirm} testID="area.changeFocus.confirm" />
        <SecondaryButton label={t('pillar.changeFocus.keep')} onPress={onKeep} testID="area.changeFocus.keep" />
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderWidth: 1,
    padding: spacing.card,
    gap: spacing.item,
  },
  close: {
    alignItems: 'flex-end',
  },
})
