import type { HealthNumberRecord } from '@tothe100/platform-storage'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import { spacing } from '../../consts'
import { useOnboarding, useThemeColors } from '../../hooks'
import { localeFor } from '../../locale'
import { mediumDate } from '../AreaDetailScreen/areaFormat'
import { CardRowButton } from '../CardRow'
import { AppText } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { answerKeys } from './consts'
import { useReadingText } from './hooks'

export type PastReadingRowProps = {
  reading: HealthNumberRecord
  onPress: () => void
  testID: string
  ref?: Ref<ViewInstance>
}

// One saved reading (design 6 D). Every row looks the same: nothing says which one counts, or compares two (ruling 3).
export const PastReadingRow = ({ reading, onPress, testID, ref }: PastReadingRowProps) => {
  const { t, i18n } = useTranslation()
  const { services } = useOnboarding()
  const themeColors = useThemeColors()
  const language = i18n.language
  const { measuredOn, inTargetRange, source } = reading
  const { type, shown, spoken } = useReadingText()(reading)
  const details = [
    mediumDate(measuredOn, language, localeFor(language, services.region)),
    t('pillar.healthNumbers.targetLine', { answer: t(answerKeys[inTargetRange]) }),
    ...(source === 'lab_photo' ? [t('healthNumbers.list.fromLab')] : []),
  ]

  return (
    <CardRowButton
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={[`${type}, ${spoken}`, ...details].join('. ')}
      onPress={onPress}
      testID={testID}
    >
      <View style={styles.row}>
        <View style={styles.texts}>
          <AppText variant="strong">{shown}</AppText>
          {details.map((line) => (
            <AppText key={line} variant="secondary">
              {line}
            </AppText>
          ))}
        </View>
        <SmallIcon name="chevron-forward" size={24} color={themeColors.accent} />
      </View>
    </CardRowButton>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
})
