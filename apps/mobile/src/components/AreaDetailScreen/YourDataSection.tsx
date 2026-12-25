import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { AppText, DividedCard } from '../OnboardingParts'
import { longDate, shortDate, type DataList } from './areaFormat'

export type YourDataSectionProps = {
  list: DataList
  today: string
  language: string
  locale: string
}

// Slot F (section 7): newest first, "—" for a day with nothing recorded (never 0). No bars, no targets, no colour.
export const YourDataSection = ({ list, today, language, locale }: YourDataSectionProps) => {
  const { t } = useTranslation()
  return (
    <View testID="area.detail.data" style={styles.section}>
      <View style={styles.heading}>
        <AppText variant="question">{t('pillar.detail.yourData')}</AppText>
        <AppText variant="secondary">{t(list.periodKey)}</AppText>
      </View>
      <DividedCard>
        {list.rows.map((row, index) => {
          const label = row.day === today ? t('pillar.detail.todaySoFar') : shortDate(row.day, language, locale)
          const spokenDate = row.day === today ? t('pillar.detail.todaySoFar') : longDate(row.day, language, locale)
          return (
            <View
              key={row.day}
              accessible
              accessibilityLabel={t('pillar.detail.dataRowA11y', { date: spokenDate, value: row.value ?? t('pillar.detail.nothingA11y') })}
              testID={`area.detail.data.row${index}`}
              style={styles.row}
            >
              <AppText>{label}</AppText>
              <AppText>{row.value ?? '—'}</AppText>
            </View>
          )
        })}
      </DividedCard>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.cardGap,
  },
  heading: {
    marginHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.card,
    paddingVertical: 10,
  },
})
