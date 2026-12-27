import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { FocusRef } from '../../accessibilityFocus'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppModal } from '../AppModal'
import { AppText, PrimaryButton, SingleChoice, type ChoiceItem } from '../OnboardingParts'

export type WhenSheetProps = {
  visible: boolean
  // Days as "YYYY-MM-DD", in order.
  choices: readonly ChoiceItem<string>[]
  // None is ticked for a day that isn't one of them.
  day: string | null
  onChoose: (day: string) => void
  onDone: () => void
  // The date link.
  returnFocusRef: FocusRef
}

// The date sheet (design 4.6), part 1: Today and Yesterday, and the saved date of an older reading (7). "Another day" needs the native calendar picker, a new
// native dependency (TODO(Sulaman), 2d); the time is not stored (no column, Q-H1), so the sheet has no time row.
export const WhenSheet = ({ visible, choices, day, onChoose, onDone, returnFocusRef }: WhenSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  return (
    <AppModal visible={visible} onRequestClose={onDone} returnFocusRef={returnFocusRef}>
      <View
        testID="healthNumbers.when.sheet"
        style={[styles.sheet, { backgroundColor: themeColors.background, borderColor: themeColors.divider, paddingBottom: insets.bottom + spacing.card }]}
      >
        <AppText variant="question">{t('healthNumbers.entry.date')}</AppText>
        <SingleChoice<string> options={choices} selected={day} onSelect={onChoose} />
        <PrimaryButton label={t('common.done')} onPress={onDone} testID="healthNumbers.when.done" />
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.card,
    padding: spacing.card,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderWidth: 1,
  },
})
