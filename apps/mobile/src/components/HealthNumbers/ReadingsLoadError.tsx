import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { SecondaryButton, StatusMessage } from '../OnboardingParts'

export type ReadingsLoadErrorProps = {
  onRetry: () => void
  // `<testID>.state.loadError` and `<testID>.tryAgain`.
  testID: string
}

export const ReadingsLoadError = ({ onRetry, testID }: ReadingsLoadErrorProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.error}>
      <StatusMessage text={t('healthNumbers.list.loadError')} testID={`${testID}.state.loadError`} />
      <SecondaryButton label={t('common.tryAgain')} onPress={onRetry} testID={`${testID}.tryAgain`} />
    </View>
  )
}

const styles = StyleSheet.create({
  error: {
    gap: spacing.item,
  },
})
