import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'
import { pillarLabelKeys, radius, spacing } from '../../consts'
import { useThemeColors, type FocusView } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'
import type { OpenHomeLink } from './types'

export type FocusCardProps = {
  focus: FocusView
  onOpen: OpenHomeLink
}

const progressBarHeight = 8

// This week's focus, slot E (build spec 5). Hidden with consent off (H1); the screen decides that.
// No praise word, confetti or colour change when the target is reached.
export const FocusCard = ({ focus, onOpen }: FocusCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  if (focus.kind === 'none') {
    return (
      <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.focus">
        <AppText variant="secondary">{t('home.focus.titleNone')}</AppText>
        <AppText>{t('home.focus.pick')}</AppText>
        {/* A text link, never a primary button: Home has one primary button at most. */}
        <TextLink role="link" label={t('home.focus.choose')} onPress={() => onOpen({ to: 'focusPicker' })} testID="home.focus.choose" />
      </View>
    )
  }

  const area = t(pillarLabelKeys[focus.pillar])
  const counts = { done: Math.min(focus.daysDone, focus.target), target: focus.target }
  const isReached = focus.daysDone >= focus.target
  const progress = isReached
    ? t('home.focus.reached', counts)
    : focus.startsToday && focus.daysDone === 0
      ? t('home.focus.startsToday', counts)
      : t('home.focus.days', counts)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('home.focus.a11yLabel', { area, progress })}
      onPress={() => onOpen({ to: 'focusDetail' })}
      testID="home.focus"
      style={({ pressed }) => [styles.card, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
    >
      <AppText variant="secondary" testID="home.focus.title">
        {t('home.focus.title', { area })}
      </AppText>
      {/* TODO(Halimat, Dr. Fatima): the action line ("Walk 20 minutes after lunch") comes from core-content, not built yet. */}
      <View style={[styles.track, { backgroundColor: themeColors.ringTrack }]}>
        <View style={[styles.fill, { backgroundColor: themeColors.accent, width: `${(counts.done / counts.target) * 100}%` }]} />
      </View>
      <AppText testID="home.focus.progress">{progress}</AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  track: {
    height: progressBarHeight,
    borderRadius: progressBarHeight / 2,
    overflow: 'hidden',
  },
  fill: {
    height: progressBarHeight,
  },
})
