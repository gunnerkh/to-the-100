import type { PillarId } from '@tothe100/core-scoring'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { focusIdeaById, pillarLabelKeys, radius, spacing } from '../../consts'
import { useThemeColors, type PastWeekFocus } from '../../hooks'
import { AppText, ProgressBar } from '../OnboardingParts'

export type WeekFocusCardProps = { pillar: PillarId; focus: PastWeekFocus }

// That week's focus, counted as the weekly review counts it. 0 days, or days that couldn't be read: the action alone.
export const WeekFocusCard = ({ pillar, focus: { action, done, target } }: WeekFocusCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const idea = focusIdeaById(action)
  const counted = Math.min(done ?? 0, target)
  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="progress.week.focus">
      <AppText variant="secondary">{t('progress.week.focus', { area: t(pillarLabelKeys[pillar]) })}</AppText>
      {idea ? <AppText>{t(idea.labelKey)}</AppText> : null}
      {counted > 0 ? (
        <>
          <ProgressBar share={counted / target} testID="progress.week.focus.bar" />
          <AppText>{t('home.focus.days', { done: counted, target })}</AppText>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
})
