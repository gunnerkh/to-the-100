import { useTranslation } from 'react-i18next'
import { Modal, StyleSheet, View } from 'react-native'
import { backdropColor, radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'

export type ChangeFocusSheetProps = {
  currentAction: string
  onConfirm: () => void
  onKeep: () => void
}

// Section 13: a focus exists this week. Close is "keep". No slide, so nothing to reduce for reduced motion.
export const ChangeFocusSheet = ({ currentAction, onConfirm, onKeep }: ChangeFocusSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <Modal transparent visible animationType="none" onRequestClose={onKeep}>
      <View style={styles.backdrop}>
        <View testID="area.changeFocus" style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider }]}>
          <View style={styles.close}>
            <TextLink label={t('common.close')} onPress={onKeep} testID="area.changeFocus.close" />
          </View>
          <AppText variant="question">{t('pillar.changeFocus.title')}</AppText>
          <AppText>{t('pillar.changeFocus.body', { currentAction })}</AppText>
          <PrimaryButton label={t('pillar.changeFocus.confirm')} onPress={onConfirm} testID="area.changeFocus.confirm" />
          <SecondaryButton label={t('pillar.changeFocus.keep')} onPress={onKeep} testID="area.changeFocus.keep" />
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: backdropColor,
  },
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
