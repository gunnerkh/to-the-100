import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing, typography } from '../../consts'
import { healthNumberIds } from '../../healthNumberEntry'
import { useDelayedFlag, useThemeColors } from '../../hooks'
import { AppText, DividedCard } from '../OnboardingParts'

const loadingTextDelayMs = 1000

// Two still rows per number, and "Loading…" after a second. A screen reader hears "Loading…" from the start.
export const PastReadingsSkeleton = () => {
  const { t } = useTranslation()
  const isTextShown = useDelayedFlag(true, loadingTextDelayMs)
  return (
    <View accessible accessibilityLabel={t('common.loading')} accessibilityState={{ busy: true }} testID="healthNumbers.list.state.loading" style={styles.sections}>
      {isTextShown ? <AppText variant="secondary">{t('common.loading')}</AppText> : null}
      {healthNumberIds.map((number) => (
        <View key={number} style={styles.section}>
          <View style={styles.besideCard}>
            <AppText variant="question">{t(`pillar.healthNumbers.${number}.name`)}</AppText>
          </View>
          <DividedCard>
            <SkeletonRow />
            <SkeletonRow />
          </DividedCard>
        </View>
      ))}
    </View>
  )
}

const SkeletonRow = () => {
  const fill = { backgroundColor: useThemeColors().surface }
  return (
    <View style={styles.row}>
      <View style={[styles.line, styles.value, fill]} />
      <View style={[styles.line, styles.details, fill]} />
    </View>
  )
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.section,
  },
  section: {
    gap: spacing.cardGap,
  },
  besideCard: {
    marginHorizontal: 4,
  },
  row: {
    minHeight: 56,
    justifyContent: 'center',
    gap: spacing.item,
    paddingVertical: spacing.item,
  },
  line: {
    borderRadius: radius.card,
  },
  value: {
    height: typography.body,
    width: '40%',
  },
  details: {
    height: typography.secondary,
    width: '80%',
  },
})
