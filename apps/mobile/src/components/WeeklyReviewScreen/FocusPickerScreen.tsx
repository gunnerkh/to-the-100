import { checkInDayFor } from '@tothe100/core-scoring'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { focusSlotFor, isPickForNextWeek } from '../../focusDays'
import { useActionError, useCheckIn, useFocusOffer, useOnboarding, useOptionalFocusDays, useOptionalQuitPlan, useRecentFocusDaysLoaded, useReviewToday, useThemeColors, useWeeklyReview } from '../../hooks'
import { dismissedPillarsFor, runningFocusRows } from '../../weeklyReview'
import { AppText } from '../OnboardingParts'
import { checkFocusToSave, FocusScreen, type FocusPicker } from './FocusStep'
import { ReviewFrame } from './ReviewFrame'
import { fallbackFocusPillar } from './reviewSession'

export type FocusPickerScreenProps = {
  // true when a focus was saved (Home or focus detail shows it straight away).
  onClose: (saved: boolean) => void
  // `choose`: Home's "Choose a focus", titled "This week's focus" (focus-detail 7). `change`: focus detail's "Change
  // focus": this week's focus, or next week's on review day after "Save my week" (S7).
  mode?: 'choose' | 'change'
}

// The focus picker on its own (section 8): no step line, Back closes, Save closes. The focus starts today: Home shows
// the latest focus that started on or before today (H8). A change inside a running week replaces its row and counts
// from today (architecture 5.3.6).
export const FocusPickerScreen = ({ onClose, mode: pickerMode = 'choose' }: FocusPickerScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const weekly = useWeeklyReview()
  const checkIn = useCheckIn()
  const reviewToday = useReviewToday()
  const { answers, services } = useOnboarding()
  const hasActiveQuitPlan = (useOptionalQuitPlan()?.activeQuitDate ?? null) !== null
  const focusDays = useOptionalFocusDays()
  const { fontScale } = useWindowDimensions()
  const handle = useRef<FocusPicker | null>(null)
  const [mode, setMode] = useState<FocusPicker['mode']>('ideas')
  const today = checkInDayFor(services.now())
  const result = checkIn.score.status === 'ready' ? checkIn.score.result : null
  // Held-back one-offs (8.1) are read before the ideas show, as the review does.
  const recentLoaded = useRecentFocusDaysLoaded()
  const rows = weekly.data.focus
  const isForNextWeek = isPickForNextWeek(weekly.data, today)
  // "Choose a focus" for next week has the review's title, "Next week's focus".
  const variant = pickerMode === 'choose' ? (isForNextWeek ? 'review' : 'choose') : isForNextWeek ? 'changeNext' : 'change'
  const slot = focusSlotFor(runningFocusRows(weekly.data, today), today, isForNextWeek)
  const offer = useFocusOffer(slot.weekStart)
  const isReady = weekly.status === 'ready' && result !== null && recentLoaded && !offer.isLoadingAlcoholLogs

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

  const actionError = useActionError()
  const { clear: clearActionError } = actionError
  const isChecking = useRef(false)
  const save = async () => {
    if (isChecking.current || handle.current?.isMeantForOldIdea()) return
    isChecking.current = true
    actionError.tryAgain()
    const checked = await checkFocusToSave(handle, offer.checkIdea).finally(() => {
      isChecking.current = false
    })
    if (checked === 'notYet') actionError.show()
    else clearActionError()
    if (typeof checked === 'string') return
    const { focus } = checked
    if (!focus) {
      onClose(false)
      return
    }
    try {
      await weekly.saveFocus(focus)
      if (pickerMode === 'change') focusDays?.showToast({ action: focus.action, next: variant === 'changeNext' })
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
      listKey={mode}
      isLarge={fontScale >= largeTextFontScale}
      onBack={back}
      onClose={() => onClose(false)}
      footer={mode === 'areas' ? null : { label: t('weeklyReview.focus.saveFocus'), onPress: () => void save(), testID: 'weeklyReview.focus.save' }}
      saveError={weekly.saveError}
      saveErrorNotice={weekly.saveErrorNotice}
      actionError={actionError.message}
    >
      <View style={styles.body}>
        <FocusScreen
          input={{
            result,
            current: slot.current,
            focusWeekStart: slot.weekStart,
            countsFrom: slot.countsFrom,
            dismissed: dismissedPillarsFor(rows, slot.weekStart),
            fallbackPillar: fallbackFocusPillar(answers),
            typicalDay: weekly.data.typicalDay,
            offer,
            ideaCanGo: offer.ideaCanGo,
            hasActiveQuitPlan,
            variant,
          }}
          handle={handle}
          onModeChange={setMode}
          onChoiceChange={clearActionError}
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
