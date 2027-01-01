import { checkInDayFor } from '@tothe100/core-scoring'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { focusSlotFor, isPickForNextWeek } from '../../focusDays'
import { useActionError, useCheckIn, useFocusOffer, useFocusRows, useLeaveInFront, useLeaveRefused, useOnboarding, useOptionalFocusDays, useOptionalQuitPlan, useRecentFocusDaysLoaded, useReviewDays, useReviewToday, useThemeColors, useWeeklyReview } from '../../hooks'
import { dismissedPillarsFor } from '../../weeklyReview'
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
  const { history: reviewDays } = useReviewDays()
  const { status: onboardingStatus, answers, services } = useOnboarding()
  const hasActiveQuitPlan = (useOptionalQuitPlan()?.activeQuitDate ?? null) !== null
  const focusDays = useOptionalFocusDays()
  const { fontScale } = useWindowDimensions()
  const handle = useRef<FocusPicker | null>(null)
  const { leave: leaveInFront } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const close = useCallback((saved: boolean) => leave(() => onClose(saved)), [leave, onClose])
  const [mode, setMode] = useState<FocusPicker['mode']>('ideas')
  const today = checkInDayFor(services.now())
  const result = checkIn.score.status === 'ready' ? checkIn.score.result : null
  // Held-back one-offs (8.1) are read before the ideas show, as the review does.
  const recentLoaded = useRecentFocusDaysLoaded()
  const rows = weekly.data.focus
  const isForNextWeek = isPickForNextWeek(weekly.data, today)
  // "Choose a focus" for next week has the review's title, "Next week's focus".
  const variant = pickerMode === 'choose' ? (isForNextWeek ? 'review' : 'choose') : isForNextWeek ? 'changeNext' : 'change'
  const focusRows = useFocusRows(today)
  const slot = focusSlotFor(focusRows, today, reviewDays, isForNextWeek)
  const offer = useFocusOffer(slot.weekStart)
  // Only before the picker opens. After that a synced focus is read behind it: the tick stays, and "Save" waits.
  const isCarryPending = focusDays?.carry.isPending === true
  const [hasOpened, setHasOpened] = useState(false)
  const isReady = weekly.status === 'ready' && result !== null && recentLoaded && (hasOpened || !isCarryPending) && !offer.isLoadingAlcoholLogs
  if (isReady && !hasOpened) setHasOpened(true)

  useEffect(() => {
    // Until the answers are read, the agreement looks like "not given".
    if (onboardingStatus !== 'ready') return
    if (checkIn.score.status === 'noConsent' || !reviewToday.hasConsent) close(false)
  }, [checkIn.score.status, reviewToday.hasConsent, close, onboardingStatus])

  // From the tap on Save: a second tap does nothing. While it is written, Back and ✕ don't either; before that they
  // take the tap back.
  const isSaving = useRef(false)
  const isWriting = useRef(false)
  const back = () => {
    if (isWriting.current) return
    if (mode === 'areas') handle.current?.closeAreas()
    else close(false)
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => subscription.remove()
  })

  const actionError = useActionError()
  const { clear: clearActionError } = actionError
  const save = async () => {
    if (isSaving.current || handle.current?.isMeantForOldIdea()) return
    isSaving.current = true
    await checkAndSave().finally(() => {
      isSaving.current = false
    })
  }
  const checkAndSave = async () => {
    actionError.tryAgain()
    const checked = await checkFocusToSave(handle, offer.checkIdea)
    if (checked === 'notYet') actionError.show()
    else clearActionError()
    if (typeof checked === 'string') return
    const { focus } = checked
    if (!focus) {
      close(false)
      return
    }
    try {
      isWriting.current = true
      await weekly.saveFocus(focus)
      leave(() => {
        if (pickerMode === 'change') focusDays?.showToast({ action: focus.action, next: variant === 'changeNext' })
        onClose(true)
      })
    } catch (error) {
      // Any other failure: weekly.saveError shows the line, and the screen stays open.
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs) leaveRefused(refusedAs, () => onClose(false))
    } finally {
      isWriting.current = false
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
      onClose={() => {
        if (!isWriting.current) close(false)
      }}
      footer={mode === 'areas' || isCarryPending ? null : { label: t('weeklyReview.focus.saveFocus'), onPress: () => void save(), testID: 'weeklyReview.focus.save' }}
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
