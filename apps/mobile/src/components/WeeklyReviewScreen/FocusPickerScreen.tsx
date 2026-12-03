import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native'
import { checkInDayFor } from '../../checkInAnswers'
import { largeTextFontScale, spacing } from '../../consts'
import { useCheckIn, useOnboarding, useOptionalQuitPlan, useReviewToday, useThemeColors, useWeeklyReview } from '../../hooks'
import { currentFocusFor, dismissedPillarsFor } from '../../weeklyReview'
import { AppText } from '../OnboardingParts'
import { FocusScreen, type FocusPicker } from './FocusStep'
import { ReviewFrame } from './ReviewFrame'
import { fallbackFocusPillar } from './reviewSession'

export type FocusPickerScreenProps = {
  // true when a focus was saved (Home shows it straight away).
  onClose: (saved: boolean) => void
}

// The focus picker on its own, from Home's "Choose a focus" (section 8): no step line, Back closes, Save closes to
// Home. The focus starts today: Home shows the latest focus that started on or before today (H8).
export const FocusPickerScreen = ({ onClose }: FocusPickerScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const weekly = useWeeklyReview()
  const checkIn = useCheckIn()
  const reviewToday = useReviewToday()
  const { answers, services } = useOnboarding()
  const hasActiveQuitPlan = (useOptionalQuitPlan()?.activeQuitDate ?? null) !== null
  const { fontScale } = useWindowDimensions()
  const handle = useRef<FocusPicker | null>(null)
  const [mode, setMode] = useState<FocusPicker['mode']>('ideas')
  const today = checkInDayFor(services.now())
  const result = checkIn.score.status === 'ready' ? checkIn.score.result : null
  const isReady = weekly.status === 'ready' && result !== null

  useEffect(() => {
    if (checkIn.score.status === 'noConsent' || !reviewToday.hasConsent) onClose(false)
  }, [checkIn.score.status, reviewToday.hasConsent, onClose])

  const back = () => (mode === 'areas' ? handle.current?.closeAreas() : onClose(false))
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => subscription.remove()
  })

  const save = async () => {
    const focus = handle.current?.toSave() ?? null
    if (!focus) {
      onClose(false)
      return
    }
    try {
      await weekly.saveFocus(focus)
      onClose(true)
    } catch {
      // weekly.saveError shows the line; the screen stays open.
    }
  }

  if (!isReady) {
    return (
      <View testID="weeklyReview.focus" style={[styles.centered, { backgroundColor: themeColors.background }]}>
        <ActivityIndicator color={themeColors.accent} />
        <AppText>{t('common.loading')}</AppText>
      </View>
    )
  }

  return (
    <ReviewFrame
      testID={mode === 'areas' ? 'weeklyReview.areaPicker' : 'weeklyReview.focus'}
      showProgress={false}
      progress={0}
      progressLabel=""
      stepLine={null}
      isLarge={fontScale >= largeTextFontScale}
      onBack={back}
      onClose={() => onClose(false)}
      footer={mode === 'areas' ? null : { label: t('weeklyReview.focus.saveFocus'), onPress: () => void save(), testID: 'weeklyReview.focus.save' }}
      saveError={weekly.saveError}
    >
      <View style={styles.body}>
        <FocusScreen
          input={{
            result,
            current: currentFocusFor(weekly.data.focus, today),
            focusWeekStart: today,
            dismissed: dismissedPillarsFor(weekly.data.focus, today),
            fallbackPillar: fallbackFocusPillar(answers),
            typicalDay: weekly.data.typicalDay,
            wheelchair: answers.profile.wheelchair === true,
            hasActiveQuitPlan,
          }}
          handle={handle}
          onModeChange={setMode}
        />
      </View>
    </ReviewFrame>
  )
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
    gap: spacing.card,
  },
  body: {
    gap: spacing.card,
  },
})
