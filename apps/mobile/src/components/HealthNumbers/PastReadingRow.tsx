import type { HealthNumberRecord, ImportedReadingRecord } from '@tothe100/platform-storage'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import { spacing } from '../../consts'
import { useOnboarding, useThemeColors } from '../../hooks'
import { localeFor } from '../../locale'
import { isImportedReading, type PastReading } from '../../pastReadings'
import { spokenLines } from '../../spokenLines'
import { mediumDate } from '../AreaDetailScreen/areaFormat'
import { CardRowButton } from '../CardRow'
import { AppText } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { answerKeys } from './consts'
import { useImportedText, useReadingText } from './hooks'

export type PastReadingRowProps = {
  reading: PastReading
  onPress: () => void
  testID: string
  ref?: Ref<ViewInstance>
}

type RowLines = { title: string; spokenTitle: string; details: string[] }

// One saved reading (design 6 D). Every row looks the same: nothing says which one counts, or compares two (ruling 3).
export const PastReadingRow = ({ reading, onPress, testID, ref }: PastReadingRowProps) => {
  const { t, i18n } = useTranslation()
  const { services } = useOnboarding()
  const themeColors = useThemeColors()
  const language = i18n.language
  const readingText = useReadingText()
  const importedText = useImportedText()

  const typedLines = (typed: HealthNumberRecord): RowLines => {
    const { type, shown, spoken } = readingText(typed)
    return {
      title: shown,
      spokenTitle: `${type}, ${spoken}`,
      details: [
        mediumDate(typed.measuredOn, localeFor(language, services.region)),
        t('pillar.healthNumbers.targetLine', { answer: t(answerKeys[typed.inTargetRange]) }),
        ...(typed.source === 'lab_photo' ? [t('healthNumbers.list.fromLab')] : []),
      ],
    }
  }
  // 6.1: without its numbers on this phone the row has the name, never "—/—".
  const importedLines = (imported: ImportedReadingRecord): RowLines => {
    const { when, source, status } = importedText(imported)
    if (!imported.numbers) {
      const name = t('pillar.healthNumbers.bloodPressure.name')
      return { title: name, spokenTitle: name, details: [when, source, status, t('healthNumbers.list.numbersElsewhere')] }
    }
    const { type, shown, spoken } = readingText({ numberType: 'blood_pressure', unit: 'mmHg', ...imported.numbers })
    return { title: shown, spokenTitle: `${type}, ${spoken}`, details: [when, source, status] }
  }
  const { title, spokenTitle, details } = isImportedReading(reading) ? importedLines(reading) : typedLines(reading)

  return (
    <CardRowButton
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={spokenLines([spokenTitle, ...details])}
      onPress={onPress}
      testID={testID}
    >
      <View style={styles.row}>
        <View style={styles.texts}>
          <AppText variant="strong">{title}</AppText>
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
