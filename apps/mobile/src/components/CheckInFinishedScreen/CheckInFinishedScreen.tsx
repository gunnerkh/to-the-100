import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useRef, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { pillarLabelKeys, radius, spacing } from '../../consts'
import { useCheckIn, useFinishedCheckIn, useLeaveInFront, useThemeColors } from '../../hooks'
import { sentenceLines } from '../../sentenceLines'
import { TeaDrawing } from '../Drawings'
import { FocusProgress } from '../HomeScreen'
import { AppText, PrimaryButton } from '../OnboardingParts'

export type CheckInFinishedScreenProps = {
  // Back to the screen the check-in was opened from.
  onClose: () => void
}

// After the day's first Done (docs/design/looks-2026-12-25, notes.md 6). It stands where the check-in was, so Android
// Back does what "Done" does. It says what is stored and nothing about health or the score.
export const CheckInFinishedScreen = ({ onClose }: CheckInFinishedScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { status, isDone } = useCheckIn()
  const { checkInDays, focus } = useFinishedCheckIn()
  const { leave } = useLeaveInFront()
  const titleRef = useRef<ComponentRef<typeof Text>>(null)

  useEffect(() => {
    const frame = focusOn(titleRef)
    return () => cancelAnimationFrame(frame)
  }, [])

  // The next check-in day began, the answers were deleted, or a link opened this screen: "All done for today" isn't true.
  // A reminder's check-in can be on top of it by then; that one stays open.
  const isOutdated = status === 'ready' && !isDone
  useEffect(() => {
    if (isOutdated) leave(onClose)
  }, [isOutdated, leave, onClose])

  const hasWeek = checkInDays > 0 || focus.kind === 'active'

  return (
    <View testID="checkIn.finished" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} testID="checkIn.finished.scroll">
        <TeaDrawing testID="checkIn.finished.drawing" />
        <AppText variant="title" isCentred ref={titleRef} testID="checkIn.finished.title">
          {sentenceLines(t('home.doneMessage'))}
        </AppText>
        {hasWeek ? (
          <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="checkIn.finished.week">
            <AppText variant="question">{t('weeklyReview.week.title')}</AppText>
            {checkInDays > 0 ? (
              <View style={styles.checkIns}>
                <Ionicons name="checkmark-circle" size={tickSize} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
                <View style={styles.checkInsText}>
                  <AppText testID="checkIn.finished.checkInDays">{t('weeklyReview.week.checkInDays', { count: checkInDays })}</AppText>
                </View>
              </View>
            ) : null}
            {focus.kind === 'active' ? (
              <View style={styles.focus} testID="checkIn.finished.focus">
                <AppText variant="secondary">{t('home.focus.title', { area: t(pillarLabelKeys[focus.pillar]) })}</AppText>
                <FocusProgress focus={focus} testID="checkIn.finished.focusProgress" />
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.card, borderColor: themeColors.divider }]}>
        <PrimaryButton label={t('common.done')} onPress={() => leave(onClose)} testID="checkIn.finished.done" />
      </View>
    </View>
  )
}

// As on Home's Today card.
const tickSize = 26

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.section,
    paddingBottom: spacing.section,
    gap: spacing.section,
  },
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.cardGap,
  },
  checkIns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  checkInsText: {
    flex: 1,
  },
  focus: {
    gap: spacing.item,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    borderTopWidth: 1,
  },
})
