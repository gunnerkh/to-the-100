import { useTranslation } from 'react-i18next'
import { Modal, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { backdropColor, radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, SingleChoice } from '../OnboardingParts'

export type WhenChoice = 'today' | 'yesterday'

export type WhenSheetProps = {
  visible: boolean
  choice: WhenChoice
  onChoose: (choice: WhenChoice) => void
  onDone: () => void
}

// The date sheet (design 4.6), part 1: Today and Yesterday. "Another day" needs the native calendar picker, a new
// native dependency (TODO(Sulaman), F7 part 2 with Hirao); the time is not stored (no column, Q-H1), so the sheet has
// no time row.
export const WhenSheet = ({ visible, choice, onChoose, onDone }: WhenSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDone}>
      <View style={styles.backdrop}>
        <View
          accessibilityViewIsModal
          testID="healthNumbers.when.sheet"
          style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider, paddingBottom: insets.bottom + spacing.card }]}
        >
          <AppText variant="question">{t('healthNumbers.entry.date')}</AppText>
          <SingleChoice<WhenChoice>
            options={[
              { value: 'today', label: t('common.today'), testID: 'healthNumbers.when.option.today' },
              { value: 'yesterday', label: t('common.yesterday'), testID: 'healthNumbers.when.option.yesterday' },
            ]}
            selected={choice}
            onSelect={onChoose}
          />
          <PrimaryButton label={t('common.done')} onPress={onDone} testID="healthNumbers.when.done" />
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
    gap: spacing.card,
    padding: spacing.card,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderWidth: 1,
  },
})
