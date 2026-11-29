import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import type { SnapSource } from '../../snapItems'
import { AppText, PrimaryButton, SecondaryButton } from '../OnboardingParts'

export type DiscardDialogProps = {
  source: SnapSource
  onKeep: () => void
  onDiscard: () => void
}

// "Discard this log?" after an edit (snap-confirm 7.3). "Keep checking" is the primary; "Discard" is an outline
// button, never red. It never mentions the AI limit.
export const DiscardDialog = ({ source, onKeep, onDiscard }: DiscardDialogProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.dialog} accessibilityViewIsModal accessibilityLiveRegion="polite" testID="snap.discard">
      <AppText variant="question" testID="snap.discard.title">
        {t('snap.discard.title')}
      </AppText>
      <AppText>{t(source === 'photo' ? 'snap.discard.bodyPhoto' : 'snap.discard.bodyVoice')}</AppText>
      <PrimaryButton label={t('snap.discard.no')} onPress={onKeep} testID="snap.discard.keep" />
      <SecondaryButton label={t('snap.discard.yes')} onPress={onDiscard} testID="snap.discard.discard" />
    </View>
  )
}

const styles = StyleSheet.create({
  dialog: {
    gap: spacing.item,
  },
})
