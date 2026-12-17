import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { AppText, SecondaryButton } from '../OnboardingParts'

export type CopyNumberButtonProps = {
  number: string
  // What screen readers hear, with the number digit by digit.
  accessibilityLabel: string
  onCopy: (number: string, target: string) => void
  // The test ID of the button whose copy last succeeded; "Number copied" shows only under that one.
  copiedTarget: string | null
  testID: string
}

// "Copy number" on a phone that can't call (need-help.md 6, RF-55). After a successful copy, "Number copied" sits under
// the tapped button until the next copy (Dr. Fatima on RF-55: the system's own notice can't be relied on). Calm text, no
// icon or colour; the screen announces it.
export const CopyNumberButton = ({ number, accessibilityLabel, onCopy, copiedTarget, testID }: CopyNumberButtonProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.group}>
      <SecondaryButton label={t('help.noCalls.copy')} accessibilityLabel={accessibilityLabel} onPress={() => onCopy(number, testID)} testID={testID} />
      {copiedTarget === testID ? (
        <AppText variant="secondary" testID={`${testID}.copied`}>
          {t('help.noCalls.copied')}
        </AppText>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
