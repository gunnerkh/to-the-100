import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { useThemeColors, type FocusView } from '../../hooks'
import { AppText } from '../OnboardingParts'

export type ActiveFocus = Extract<FocusView, { kind: 'active' }>

const countsOf = ({ daysDone, target }: ActiveFocus) => ({ done: Math.min(daysDone, target), target })

export const focusProgressText = (t: TFunction, focus: ActiveFocus): string => {
  const counts = countsOf(focus)
  if (focus.startsTomorrow) return t('home.focus.startsTomorrow')
  if (focus.daysDone >= focus.target) return t('home.focus.reached', counts)
  if (focus.startsToday && focus.daysDone === 0) return t('home.focus.startsToday', counts)
  return t('home.focus.days', counts)
}

const progressBarHeight = 8

// This week's focus as a bar and words: on Home's focus card and the finished check-in screen.
export const FocusProgress = ({ focus, testID }: { focus: ActiveFocus; testID?: string }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { done, target } = countsOf(focus)
  return (
    <>
      {/* K5: "Starts tomorrow" replaces the bar until the focus week starts. */}
      {focus.startsTomorrow ? null : (
        <View style={[styles.track, { backgroundColor: themeColors.ringTrack }]}>
          <View style={[styles.fill, { backgroundColor: themeColors.scoreArc, width: `${(done / target) * 100}%` }]} />
        </View>
      )}
      <AppText testID={testID}>{focusProgressText(t, focus)}</AppText>
    </>
  )
}

const styles = StyleSheet.create({
  track: {
    height: progressBarHeight,
    borderRadius: progressBarHeight / 2,
    overflow: 'hidden',
  },
  fill: {
    height: progressBarHeight,
  },
})
