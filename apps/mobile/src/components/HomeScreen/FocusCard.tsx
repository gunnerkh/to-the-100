import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'
import { pillarLabelKeys, radius, spacing } from '../../consts'
import { useThemeColors, type FocusView } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'
import { FocusProgress, focusProgressText } from './FocusProgress'
import type { OpenHomeLink } from './types'

export type FocusCardProps = {
  focus: FocusView
  onOpen: OpenHomeLink
}

// This week's focus, slot E (build spec 5). Hidden with consent off (H1); the screen decides that.
// No praise word, confetti or colour change when the target is reached.
export const FocusCard = ({ focus, onOpen }: FocusCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  if (focus.kind === 'none') {
    return (
      <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="home.focus">
        <AppText variant="secondary">{t('home.focus.titleNone')}</AppText>
        <AppText>{t('home.focus.pick')}</AppText>
        {/* A text link, never a primary button: Home has one primary button at most. */}
        <TextLink isFlush role="link" label={t('home.focus.choose')} onPress={() => onOpen({ to: 'focusPicker' })} testID="home.focus.choose" />
      </View>
    )
  }

  const area = t(pillarLabelKeys[focus.pillar])
  const action = t(focus.actionKey)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('home.focus.a11yLabel', { area, progress: `${action}. ${focusProgressText(t, focus)}` })}
      onPress={() => onOpen({ to: 'focusDetail' })}
      testID="home.focus"
      style={({ pressed }) => [styles.card, { backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
    >
      <AppText variant="secondary" testID="home.focus.title">
        {t('home.focus.title', { area })}
      </AppText>
      {/* The action from the draft focus library (consts/weeklyReview.ts) until core-content exists. */}
      <AppText testID="home.focus.action">{action}</AppText>
      <FocusProgress focus={focus} testID="home.focus.progress" />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
})
