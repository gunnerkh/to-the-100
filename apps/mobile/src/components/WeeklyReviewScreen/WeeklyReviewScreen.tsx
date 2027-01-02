import { checkInDayFor, type FocusDay, type ScoreResult } from '@tothe100/core-scoring'
import type { SupportedLanguage } from '@tothe100/core-i18n'
import { supportedLanguages } from '@tothe100/core-i18n'
import { healthSaveRefusalOf, type HealthSaveRefusal, type PeriodicAnswer, type WeeklyAnswers } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, Keyboard, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { focusNow, type FocusTarget } from '../../accessibilityFocus'
import type { LastWeeklyScore } from '../../homeState'
import { measureText, measureUnitFor, unitLabelKeys, type TypedMeasure } from '../../measureUnits'
import { checkMeasure, lastWeightFor, type MeasureCheck } from '../../measureCheck'
import { addDays, type AnswersChange, type AnswersPatch } from '../../checkInAnswers'
import { canCalculateScore } from '../../onboardingFlow'
import { nextReviewWeekday } from '../../reviewDays'
import type { ScoreReasonLink } from '../../scoreReasonLink'
import { lastWeeklyScoreFor, type WeeklyScoreState } from '../../scoreTrend'
import { largeTextFontScale, spacing, weeklyReviewConfig } from '../../consts'
import {
  newNotice,
  TypedNumbersContext,
  useActionError,
  useCheckIn,
  useDelayedFlag,
  useFocusOffer,
  useFocusRows,
  useRecentFocusDaysLoaded,
  useIsOffline,
  useLeaveInFront,
  useLeaveRefused,
  useMealLogs,
  useOnboarding,
  useOptionalFocusDays,
  useOptionalQuitPlan,
  useReducedMotion,
  useReviewDays,
  useReviewToday,
  useSaveOnAppLeave,
  useScreenReaderEnabled,
  useSecondQuestion,
  useThemeColors,
  useTypedNumbers,
  useUnits,
  useWeeklyReview,
  unreadNotice,
  type EntryMessage,
  type Notice,
} from '../../hooks'
import {
  blockOf,
  latestFocusFor,
  dismissedPillarsFor,
  monthOf,
  quitOfferFor,
  reviewMinutesFor,
  stepLineFor,
  withOtherDayFilled,
  type OtherDay,
  type ReviewWeek,
  type ScreenId,
} from '../../weeklyReview'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { ValueCheckDialog } from '../ValueCheckDialog'
import { checkFocusToSave, FocusScreen, type FocusPicker, type FocusPickerInput } from './FocusStep'
import { OtherDaysQuestion } from './OtherDaysQuestion'
import { ClosePeopleQuestion, GroupsQuestion, MeasureQuestion, PurposeQuestion, Who5Question, type CommittedMeasure } from './PeriodicScreens'
import { CigarettesQuestion, SittingQuestion, SocialQuestion, StrengthQuestion, TypicalDayQuestion } from './QuestionScreens'
import { ReviewFrame } from './ReviewFrame'
import { asksCigarettesFor, buildReviewSession, fallbackFocusPillar, type ReviewSession } from './reviewSession'
import { WeekStep } from './WeekStep'

export type ReviewExit = 'weekSaved' | 'changesSaved' | null

export type WeeklyReviewScreenProps = {
  // "edit": Progress → "Change answers" (section 11): no step 1, no focus step, "Done" at the end.
  mode: 'review' | 'edit'
  onClose: (exit: ReviewExit) => void
  onNeedHelp: () => void
  onOpenQuitPlan: () => void
  // Left out while the paywall is not built: step 1 then has no line about a personal insight.
  onOpenPaywall?: () => void
  // Step 1's "See why" (section 4): Why your score moved, or How your score works at What changed this week.
  onOpenScoreReason: (link: ScoreReasonLink) => void
}

const answerButtonScreens = (screen: ScreenId) =>
  screen === 'typicalDay' || screen.startsWith('who5') || screen.startsWith('purpose') || screen === 'closePeople' || screen === 'groups'

// A weight or waist that isn't saved yet: `checkMeasure` refused it or wants to ask first.
type OpenMeasure = { kind: 'weight' | 'waist'; typed: TypedMeasure; check: MeasureCheck; typedAtEraseCount?: number }

const refusedKeys = { weight: 'valueCheck.weightRefused', waist: 'valueCheck.waistRefused' } as const

const noFocusDays: readonly FocusDay[] = []

// Home's comparison for step 1 (rows 7 and 8); none while it is still read or without a score.
const weeklyScoreFor = (state: WeeklyScoreState, result: ScoreResult | null): LastWeeklyScore | null => {
  if (!result) return null
  const weekly = lastWeeklyScoreFor(state, result)
  return weekly.status === 'pending' ? null : weekly.weekly
}

const itemIndexOf = (screen: ScreenId) => Number(screen.split('.')[1] ?? 0)

const languageOf = (language: string): SupportedLanguage =>
  (supportedLanguages as readonly string[]).includes(language) ? (language as SupportedLanguage) : 'en'

// The weekly review (docs/design/weekly-review.md 1.0): a pushed screen, one step per screen.
export const WeeklyReviewScreen = (props: WeeklyReviewScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const weekly = useWeeklyReview()
  const checkIn = useCheckIn()
  const reviewToday = useReviewToday()
  // It closes once, also when the agreement went off and a save was refused in the same moment.
  const { leave: leaveInFront } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const { onClose } = props
  const close = useCallback((exit: ReviewExit) => leave(() => onClose(exit)), [leave, onClose])
  const closeRefused = useCallback((refusedAs: HealthSaveRefusal) => leaveRefused(refusedAs, () => onClose(null)), [leaveRefused, onClose])
  const week = props.mode === 'edit' ? reviewToday.editable : (reviewToday.review?.week ?? null)
  const isUnavailable = weekly.status === 'ready' && checkIn.status === 'ready' && (!reviewToday.hasConsent || !week)
  // Step 1's trend is fixed when the review opens, so a review waits for the last weekly score Home compares with (a moment
  // after load); otherwise a review opened at once would never show the trend. Only before it opens, and for at most
  // `weeklyScoreWaitMs`: then step 1 shows the number alone. Once open, a quiet reload (a new check-in day) makes the
  // score pending again, and that must never take the open review down to the spinner (Hirao, #447).
  const hasOpened = useRef(false)
  // Step 1 is fixed when the review opens, so its focus result waits for the counted days (MF-19). A failed read
  // does not block the review: the card then shows the action only, as with 0 days.
  const focusDays = useOptionalFocusDays()
  const isFocusDaysLoading = (focusDays?.status === 'loading' || (focusDays?.status === 'ready' && !focusDays.areDaysRead)) && !hasOpened.current
  const isWeeklyScorePending = props.mode === 'review' && checkIn.score.status === 'ready' && checkIn.lastWeeklyScore.status === 'pending'
  const isWeeklyWaitOver = useDelayedFlag(isWeeklyScorePending && !hasOpened.current, weeklyReviewConfig.weeklyScoreWaitMs)
  const isWeeklyScoreLoading = isWeeklyScorePending && !hasOpened.current && !isWeeklyWaitOver

  // Section 14: with consent off (or no review today) a reminder tap or a stale link just goes back to Home.
  useEffect(() => {
    if (isUnavailable) close(null)
  }, [close, isUnavailable])

  if (weekly.status === 'ready' && checkIn.status === 'ready' && week && reviewToday.onboardingDay && !isFocusDaysLoading && !isWeeklyScoreLoading) {
    hasOpened.current = true
    return <ReviewContent {...props} onClose={close} onRefused={closeRefused} week={week} onboardingDay={reviewToday.onboardingDay} isFirstReview={reviewToday.review?.isFirst ?? false} />
  }
  const failed = weekly.status === 'error' || checkIn.status === 'error'
  return (
    <View testID="weeklyReview.screen" style={[styles.centered, { backgroundColor: themeColors.background }]} accessibilityLiveRegion="polite">
      {failed ? (
        <>
          <StatusMessage text={t('weeklyReview.loadError')} testID="weeklyReview.state.error" />
          <PrimaryButton
            label={t('common.tryAgain')}
            onPress={() => {
              weekly.retry()
              checkIn.retry()
            }}
            testID="weeklyReview.tryAgain"
          />
          <TextLink label={t('common.close')} onPress={() => close(null)} testID="weeklyReview.close" />
        </>
      ) : (
        <>
          <ActivityIndicator color={themeColors.accent} />
          <AppText>{t('common.loading')}</AppText>
        </>
      )}
    </View>
  )
}

type ReviewContentProps = WeeklyReviewScreenProps & {
  week: ReviewWeek
  onboardingDay: string
  isFirstReview: boolean
  // The health agreement refused an answer (RF-250): the review closes, and the toast says why.
  onRefused: (refusedAs: HealthSaveRefusal) => void
}

const ReviewContent = ({ mode, week, onboardingDay, isFirstReview, onClose, onRefused, onNeedHelp, onOpenQuitPlan, onOpenPaywall, onOpenScoreReason }: ReviewContentProps) => {
  const { t, i18n } = useTranslation()
  const weekly = useWeeklyReview()
  // A health erase makes the check-in load again, and the review then opens anew with a new count.
  const [openedAtEraseCount] = useState(weekly.eraseCountNow)
  const checkIn = useCheckIn()
  const mealLogs = useMealLogs()
  const { answers, completedAt, healthConsent, services } = useOnboarding()
  const { history: reviewDays } = useReviewDays()
  const isOffline = useIsOffline()
  const isScreenReaderOn = useScreenReaderEnabled()
  const isReducedMotion = useReducedMotion()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  const today = checkInDayFor(services.now())
  const result = checkIn.score.status === 'ready' ? checkIn.score.result : null
  // Quit mode: an active quit plan (quit-plan 7). The cigarettes question and its quit offer are left out then.
  const quitMode = (useOptionalQuitPlan()?.activeQuitDate ?? null) !== null
  // The provider's rows are for the provider's focus week; if that ever differs from the review's focus week the count
  // shows 0. Today that happens only when the focus row is more than 10 days old, which is acceptable (Hirao, MF-19).
  const focusDays = useOptionalFocusDays()?.days ?? noFocusDays
  const focusRows = useFocusRows(week.reviewDay)

  const [session] = useState<ReviewSession>(() =>
    buildReviewSession({
      mode,
      week,
      isFirstReview,
      today,
      onboardingDay,
      answers,
      reviewDays,
      data: weekly.data,
      focusRows,
      answersFor: checkIn.answersFor,
      mealLogFor: (day) => mealLogs?.forDay(day) ?? null,
      health: checkIn.health,
      isHealthOn: canCalculateScore(healthConsent),
      result,
      // Home's comparison (rows 7 and 8), read with the score above; the screen waited for it.
      lastWeeklyScore: weeklyScoreFor(checkIn.lastWeeklyScore, result),
      scoringUpdated: checkIn.scoringUpdated,
      language: languageOf(i18n.language),
      isOffline,
      hasPaywall: onOpenPaywall !== undefined,
      quitMode,
      focusDays,
    }),
  )
  const { screens } = session
  const [index, setIndex] = useState(session.startIndex)
  const [showTvAlone, setShowTvAlone] = useState(false)
  const [savedMeasures, setSavedMeasures] = useState<{ weight: boolean; waist: boolean }>({ weight: false, waist: false })
  // Counts the changes in each field, so a save that ends after a newer change doesn't say "Saved" about it.
  const measureEdits = useRef({ weight: 0, waist: 0 })
  // Read by Continue only. Leaving the field or the review says nothing and doesn't save the number (profile 5.1).
  const openMeasure = useRef<OpenMeasure | null>(null)
  const [askedMeasure, setAskedMeasure] = useState<OpenMeasure | null>(null)
  const [isAsking, setAsking] = useState(false)
  const [refusal, setRefusal] = useState<EntryMessage | null>(null)
  const continueRef = useRef<ViewInstance | null>(null)
  const afterWindowRef = useRef<FocusTarget>(null)
  const [quitOfferHidden, setQuitOfferHidden] = useState(false)
  const stepLineRef = useRef<ViewInstance | null>(null)
  const typedNumbers = useTypedNumbers()
  useSaveOnAppLeave(typedNumbers)
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const secondQuestion = useSecondQuestion(scrollRef)
  const { canStop, stop, letGo, startVisit } = secondQuestion
  const lastAnswer = useRef<Partial<WeeklyAnswers>>({})
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const focusHandle = useRef<FocusPicker | null>(null)
  const [focusMode, setFocusMode] = useState<FocusPicker['mode']>('ideas')
  const screen = screens[index] ?? 'week'
  const record = weekly.data.weeks.find((entry) => entry.weekStart === week.weekStart) ?? null
  const { updateState, savePeriodic: storePeriodic } = weekly
  const isRefused = useRef(false)
  const closeIfRefused = useCallback(
    (error: unknown) => {
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs) {
        isRefused.current = true
        onRefused(refusedAs)
      }
      return false
    },
    [onRefused],
  )
  // Done and "Save my week" wait for every save still running. One that failed shows its line, also when a later one worked and
  // took the usual line away.
  const runningSaves = useRef(new Set<Promise<boolean>>())
  const failedSaves = useRef(0)
  const [unsavedNotice, setUnsavedNotice] = useState<Notice | null>(null)
  const keepRunning = useCallback((saving: Promise<boolean>) => {
    setUnsavedNotice(null)
    runningSaves.current.add(saving)
    void saving.then((isSaved) => {
      runningSaves.current.delete(saving)
      if (!isSaved) failedSaves.current += 1
    })
    return saving
  }, [])
  const areRunningSaved = useCallback(async () => {
    setUnsavedNotice(null)
    const failedBefore = failedSaves.current
    // An answer can be changed while this waits: then that save counts too.
    while (runningSaves.current.size > 0) await Promise.all(runningSaves.current)
    if (failedSaves.current === failedBefore) return true
    // Refused or after a health erase, the review closes by itself.
    if (!isRefused.current && weekly.eraseCountNow() === openedAtEraseCount) setUnsavedNotice(newNotice())
    return false
  }, [openedAtEraseCount, weekly])
  // The last save, which ends after all the earlier ones. Done never says "saved" when it failed.
  const lastSave = useRef<Promise<boolean>>(Promise.resolve(true))
  const savePeriodic = useCallback(
    (answer: PeriodicAnswer, typedAtEraseCount?: number) => {
      lastSave.current = keepRunning(storePeriodic(answer, typedAtEraseCount).catch(closeIfRefused))
      return lastSave.current
    },
    [closeIfRefused, keepRunning, storePeriodic],
  )

  // Saved once when the review opens: the plan (so "Change answers" shows the same screens), the resume point
  // and "started" for Home's "Finish your weekly review" (K1). After a health erase the review opens again and plans anew.
  useEffect(() => {
    updateState((state) => ({ ...state, ...session.openedState }), { isAppMade: true })
  }, [session, updateState])

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
  }, [])

  // A new screen puts screen reader focus on its step line (section 3, "Moving on").
  useEffect(() => {
    focusNow(stepLineRef)
  }, [index])

  const answer = useCallback(
    (patch: Partial<WeeklyAnswers>, typedAtEraseCount?: number) => {
      letGo()
      lastAnswer.current = patch
      lastSave.current = keepRunning(
        weekly
          .answerWeek(week.weekStart, patch, typedAtEraseCount)
          // Also true for a number dropped after a health erase, which is no "saved".
          .then((isDone) => isDone && (typedAtEraseCount === undefined || typedAtEraseCount === weekly.eraseCountNow()))
          .catch(closeIfRefused),
      )
    },
    [closeIfRefused, keepRunning, letGo, weekly, week.weekStart],
  )

  // The same for "Fill in other days": the check-in stores these, in an order of its own.
  const lastOtherDaySave = useRef<Promise<boolean>>(Promise.resolve(true))
  const answerOtherDay = (otherDay: OtherDay, change: AnswersPatch | AnswersChange) => {
    const saving = checkIn.answer(otherDay.day, change).then((isSaved) => {
      if (isSaved) updateState((state) => withOtherDayFilled(state, week.weekStart, otherDay), { isAppMade: true })
      return isSaved
    })
    lastOtherDaySave.current = keepRunning(saving.catch(closeIfRefused))
  }

  const isFinishing = useRef(false)
  // From the tap on "Save my week": a second tap does nothing. While it is written, Back and ✕ don't either; before that it takes
  // the tap back.
  const isSavingWeek = useRef(false)
  const isWritingWeek = useRef(false)
  const finish = useCallback(async () => {
    if (isFinishing.current) return
    isFinishing.current = true
    const isSaved = (await areRunningSaved()) && (await lastSave.current) && (await lastOtherDaySave.current)
    isFinishing.current = false
    if (isSaved) onClose(mode === 'edit' ? 'changesSaved' : 'weekSaved')
    // Otherwise the screen stays, with the message of the failed save. Refused, or dropped after a health erase, the review
    // closes by itself.
  }, [areRunningSaved, mode, onClose])

  const goTo = useCallback(
    (next: number) => {
      setShowTvAlone(false)
      setRefusal(null)
      startVisit()
      if (next >= screens.length) {
        void finish()
        return
      }
      setIndex(next)
      const nextScreen = screens[next]
      if (mode === 'review' && nextScreen && next > screens.indexOf(weekly.data.state.reached?.screen ?? 'week')) {
        updateState((state) => ({ ...state, reached: { weekStart: week.weekStart, screen: nextScreen } }))
      }
    },
    [finish, mode, screens, startVisit, updateState, week.weekStart, weekly.data.state.reached],
  )

  const units = useUnits()

  const saveMeasure = async ({ kind, check, typedAtEraseCount }: OpenMeasure) => {
    const editsAtStart = measureEdits.current[kind]
    const isSaved = await savePeriodic({ answerType: kind, answeredOn: today, value: check.value, itemAnswers: null }, typedAtEraseCount)
    if (isSaved && measureEdits.current[kind] === editsAtStart) setSavedMeasures((saved) => ({ ...saved, [kind]: true }))
  }

  // "Saved" is about the number in the field: another one may still need a question, or be refused.
  const editMeasure = (kind: 'weight' | 'waist') => {
    measureEdits.current[kind] += 1
    setRefusal(null)
    setSavedMeasures((saved) => ({ ...saved, [kind]: false }))
  }

  const commitMeasure = (kind: 'weight' | 'waist', { typed, metric, typedAtEraseCount, isUnitCorrection }: CommittedMeasure) => {
    const periodic = isUnitCorrection ? weekly.data.periodic.filter(({ answeredOn }) => answeredOn !== today) : weekly.data.periodic
    const lastWeight = lastWeightFor(today, {
      periodic,
      setupWeightKg: answers.profile.weightKg,
      completedAt,
      healthWeights: weekly.data.healthWeights,
      isHealthOn: canCalculateScore(healthConsent),
    })
    const measure = { kind, typed, check: checkMeasure(kind, metric, lastWeight), typedAtEraseCount }
    if (measure.check.outcome === 'save') void saveMeasure(measure)
    else openMeasure.current = measure
  }

  const stopForMeasure = (measure: OpenMeasure | null): boolean => {
    if (!measure) return false
    if (measure.check.outcome === 'refused') setRefusal({ text: t(refusedKeys[measure.kind], { unit: t(unitLabelKeys[measureUnitFor(measure.kind, units)]) }), notice: newNotice() })
    else {
      Keyboard.dismiss()
      afterWindowRef.current = continueRef.current
      setAskedMeasure(measure)
      setAsking(true)
    }
    return true
  }

  const next = () => {
    lastAnswer.current = {}
    openMeasure.current = null
    typedNumbers.saveAll()
    if (stopForMeasure(openMeasure.current)) return
    // Section 15: a second question without an answer that has not been in view is shown first, once per visit.
    // `record` is from before a number typed just now (RF-168).
    const given = { ...record, ...lastAnswer.current }
    const isTvHidden = isLarge && !showTvAlone && (record?.sittingHours ?? null) === null
    const isFollowUpOpen = screen === 'social' && (given.socialDays ?? 0) > 0 && (given.callShare ?? null) === null
    const isTvOpen = screen === 'sitting' && (isTvHidden || (given.tvHours ?? null) === null)
    if (canStop() && (isFollowUpOpen || isTvOpen)) {
      if (isTvOpen && isTvHidden) setShowTvAlone(true)
      stop()
      return
    }
    goTo(index + 1)
  }

  // "Yes, save it" goes on the way Continue would have.
  const confirmMeasure = () => {
    if (!askedMeasure) return
    afterWindowRef.current = stepLineRef.current
    setAsking(false)
    void saveMeasure(askedMeasure)
    goTo(index + 1)
  }

  const back = useCallback(() => {
    if (isWritingWeek.current) return
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    typedNumbers.saveAll()
    if (index === 0) {
      onClose(null)
      return
    }
    goTo(index - 1)
  }, [goTo, index, onClose, typedNumbers])

  const close = () => {
    if (isWritingWeek.current) return
    typedNumbers.saveAll()
    onClose(null)
  }

  // Android system back does what Back does.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => subscription.remove()
  }, [back])

  // Answer-button screens move on by themselves after about 300 ms (at once with reduced motion), never with a
  // screen reader on (the footer shows Continue instead).
  const answered = useCallback(() => {
    if (isScreenReaderOn) return
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    advanceTimer.current = setTimeout(() => goTo(index + 1), isReducedMotion ? 0 : weeklyReviewConfig.autoAdvanceMs)
  }, [goTo, index, isReducedMotion, isScreenReaderOn])

  // WHO-5 and purpose: a draft on the phone until every statement is answered; stored only when complete (6.1, 7).
  const answerItem = (kind: 'who5' | 'purpose', itemIndex: number, value: number) => {
    lastSave.current = keepRunning(weekly.answerItem({ kind, weekStart: week.weekStart, index: itemIndex, value, today }).catch(closeIfRefused))
    answered()
  }

  const draftValue = (kind: 'who5' | 'purpose', itemIndex: number): number | null => {
    const draft = weekly.data.state[kind === 'who5' ? 'who5Draft' : 'purposeDraft']
    return draft?.weekStart === week.weekStart ? (draft.answers[itemIndex] ?? null) : null
  }

  const latestToday = (type: PeriodicAnswer['answerType']) =>
    weekly.data.periodic.find((entry) => entry.answerType === type && entry.answeredOn === today)?.value ?? null

  const skip = () => {
    typedNumbers.dropAll()
    // A skipped WHO-5 statement means no WHO-5 this month (6.1); nothing is stored for a skipped screen.
    if (screen.startsWith('who5')) updateState((state) => ({ ...state, who5SkippedMonth: monthOf(week.reviewDay), who5Draft: null }))
    goTo(index + 1)
  }

  const focusOffer = useFocusOffer(week.focusWeekStart, { isOpen: screen === 'focus' })
  // One-offs done in the last focus weeks (8.1) and the logged alcohol (RF-147) are read first, so no idea flashes up or
  // is ticked and dropped.
  const recentLoaded = useRecentFocusDaysLoaded()
  const focusIdeasLoaded = recentLoaded && !focusOffer.isLoadingAlcoholLogs
  const themeColors = useThemeColors()
  const pickerInput: FocusPickerInput | null = result
    ? {
        result,
        current: latestFocusFor(focusRows, week.reviewDay),
        focusWeekStart: week.focusWeekStart,
        dismissed: dismissedPillarsFor(weekly.data.focus, week.focusWeekStart),
        fallbackPillar: fallbackFocusPillar(answers),
        typicalDay: weekly.data.typicalDay,
        offer: focusOffer,
        ideaCanGo: focusOffer.ideaCanGo,
        hasActiveQuitPlan: quitMode,
      }
    : null

  const quitOffer =
    screen === 'cigarettes' && !quitOfferHidden
      ? quitOfferFor({
          answer: record?.cigarettes ?? null,
          weekStart: week.weekStart,
          weeks: weekly.data.weeks,
          onboardingPerDay: answers.tobacco.perDay,
          // Shown today counts as still showing; from tomorrow the 4 weeks apply (Dr. Fatima F3).
          shownOn: weekly.data.state.quitOfferShownOn === today ? null : weekly.data.state.quitOfferShownOn,
          today,
        })
      : null
  useEffect(() => {
    if (quitOffer && weekly.data.state.quitOfferShownOn !== today) updateState((state) => ({ ...state, quitOfferShownOn: today }), { isAppMade: true })
  }, [quitOffer, today, updateState, weekly.data.state.quitOfferShownOn])

  const step = stepLineFor(screens, index)
  const block = blockOf(screen)
  const stepLine =
    block === 'week'
      ? t('weeklyReview.step.time', { minutes: reviewMinutesFor(screens) })
      : block === 'focus'
        ? t('weeklyReview.step.last')
        : t(`weeklyReview.step.${block}`, { current: step.current, total: step.total })
  const shownStepLine = isLarge && block !== 'week' && block !== 'focus' ? t('weeklyReview.step.short', { current: step.current, total: step.total }) : stepLine
  const isLast = index === screens.length - 1
  const isQuestion = block !== 'week' && block !== 'focus'
  const autoAdvances = answerButtonScreens(screen)

  // "Save my week" (section 8): next week's focus, the review marked done, back to Home with the toast.
  const actionError = useActionError()
  const { clear: clearActionError } = actionError
  const saveWeek = async () => {
    if (isSavingWeek.current || focusHandle.current?.isMeantForOldIdea()) return
    isSavingWeek.current = true
    await checkAndSaveWeek().finally(() => {
      isSavingWeek.current = false
    })
  }
  const checkAndSaveWeek = async () => {
    if (!(await areRunningSaved())) return
    actionError.tryAgain()
    const checked = await checkFocusToSave(focusHandle, focusOffer.checkIdea)
    if (checked === 'notYet') actionError.show()
    else clearActionError()
    if (typeof checked === 'string') return
    const { focus } = checked
    try {
      isWritingWeek.current = true
      if (await weekly.saveWeek(week.weekStart, focus, openedAtEraseCount)) onClose('weekSaved')
    } catch (error) {
      // Any other failure: the save error line is shown from weekly.saveError, and the screen stays open.
      closeIfRefused(error)
    } finally {
      isWritingWeek.current = false
    }
  }

  // No "Save my week" until the ideas are shown: a save then could not keep this week's focus.
  const isCarryPending = useOptionalFocusDays()?.carry.isPending === true
  const focusFooter = focusIdeasLoaded && !isCarryPending ? { label: t('weeklyReview.focus.save'), onPress: () => void saveWeek(), testID: 'weeklyReview.focus.save' } : null
  const footer =
    screen === 'focus'
      ? focusFooter
      : autoAdvances && !isScreenReaderOn
        ? null
        : mode === 'edit' && isLast
          ? { label: t('common.done'), onPress: next, testID: 'weeklyReview.edit.done' }
          : { label: t('common.continue'), onPress: next, testID: 'weeklyReview.continue' }

  const renderScreen = () => {
    const questionProps = { week, record, weeks: weekly.data.weeks, answer }
    const secondQuestionProps = { secondQuestionRef: secondQuestion.questionRef, onSecondQuestionLayout: secondQuestion.onQuestionLayout }
    const firstQuarterly = screens.find((entry) => blockOf(entry) === 'quarterly') === screen
    switch (screen) {
      case 'week':
        return <WeekStep view={session.weekView} locale={i18n.language} onOpenTeaser={onOpenPaywall} onOpenScoreReason={onOpenScoreReason} />
      case 'typicalDay':
        return (
          <TypicalDayQuestion
            value={weekly.data.typicalDay}
            onSelect={(value) => {
              lastSave.current = keepRunning(weekly.setTypicalDay(value).catch(closeIfRefused))
              answered()
            }}
          />
        )
      case 'social':
        return <SocialQuestion {...questionProps} {...secondQuestionProps} />
      case 'strength':
        return <StrengthQuestion {...questionProps} />
      case 'sitting':
        return <SittingQuestion {...questionProps} {...secondQuestionProps} notWorking={weekly.data.typicalDay === 'notWorking'} isLarge={isLarge} showTvAlone={showTvAlone} />
      case 'cigarettes':
        return (
          <CigarettesQuestion
            {...questionProps}
            start={record?.cigarettes ?? answers.tobacco.perDay ?? 10}
            quitOffer={asksCigarettesFor(answers, quitMode) ? quitOffer : null}
            onOpenQuitPlan={onOpenQuitPlan}
            onHideQuitOffer={() => setQuitOfferHidden(true)}
          />
        )
      case 'otherDays':
        return <OtherDaysQuestion days={session.otherDays} onAnswer={answerOtherDay} scrollRef={scrollRef} />
      case 'who5.0':
      case 'who5.1':
      case 'who5.2':
      case 'who5.3':
      case 'who5.4': {
        const item = itemIndexOf(screen)
        return <Who5Question index={item} value={draftValue('who5', item)} onSelect={(value) => answerItem('who5', item, value)} onNeedHelp={onNeedHelp} />
      }
      case 'weight':
        return (
          <MeasureQuestion
            kind="weight"
            hideNumbers={answers.profile.hideWeight}
            saved={savedMeasures.weight}
            showIntro={false}
            onCommit={(number) => commitMeasure('weight', number)}
            refusal={refusal}
            onEdit={() => editMeasure('weight')}
          />
        )
      case 'purpose.0':
      case 'purpose.1': {
        const item = itemIndexOf(screen)
        return (
          <PurposeQuestion
            index={item}
            value={draftValue('purpose', item)}
            onSelect={(value) => answerItem('purpose', item, value)}
            showIntro={firstQuarterly}
          />
        )
      }
      case 'closePeople':
        return (
          <ClosePeopleQuestion
            value={latestToday('close_people')}
            showIntro={firstQuarterly}
            onSelect={(value) => {
              void savePeriodic({ answerType: 'close_people', answeredOn: today, value, itemAnswers: null })
              answered()
            }}
          />
        )
      case 'groups':
        return (
          <GroupsQuestion
            value={latestToday('groups')}
            showIntro={firstQuarterly}
            onSelect={(value) => {
              void savePeriodic({ answerType: 'groups', answeredOn: today, value, itemAnswers: null })
              answered()
            }}
          />
        )
      case 'waist':
        return (
          <MeasureQuestion
            kind="waist"
            hideNumbers={answers.profile.hideWeight}
            saved={savedMeasures.waist}
            showIntro={firstQuarterly}
            onCommit={(number) => commitMeasure('waist', number)}
            refusal={refusal}
            onEdit={() => editMeasure('waist')}
          />
        )
      case 'focus':
        if (!pickerInput) return <AppText variant="title">{t('weeklyReview.focus.title')}</AppText>
        if (!focusIdeasLoaded) {
          return (
            <View testID="weeklyReview.focus.loading">
              <ActivityIndicator color={themeColors.accent} />
              <AppText>{t('common.loading')}</AppText>
            </View>
          )
        }
        return <FocusScreen input={pickerInput} handle={focusHandle} onModeChange={setFocusMode} onChoiceChange={clearActionError} />
    }
  }

  const isAreaPicker = screen === 'focus' && focusMode === 'areas'
  const rootTestID = {
    week: 'weeklyReview.week',
    typicalDay: 'weeklyReview.typicalDay',
    social: 'weeklyReview.social',
    strength: 'weeklyReview.strength',
    sitting: 'weeklyReview.sitting',
    cigarettes: 'weeklyReview.cigarettes',
    otherDays: 'weeklyReview.otherDays',
    weight: 'weeklyReview.weight',
    closePeople: 'weeklyReview.closePeople',
    groups: 'weeklyReview.groups',
    waist: 'weeklyReview.waist',
    focus: isAreaPicker ? 'weeklyReview.areaPicker' : 'weeklyReview.focus',
  } as Partial<Record<ScreenId, string>>

  return (
    <>
      <ReviewFrame
        testID={rootTestID[screen] ?? (screen.startsWith('who5') ? 'weeklyReview.who5' : 'weeklyReview.purpose')}
        showProgress
        // This step included, so step 1 isn't empty. The words count what is done.
        progress={(index + 1) / screens.length}
        progressLabel={t('weeklyReview.progressA11yLabel', { done: index, total: screens.length })}
        stepLine={isAreaPicker ? null : shownStepLine}
        stepLineA11yLabel={stepLine}
        stepLineRef={stepLineRef}
        scrollRef={scrollRef}
        pageKey={screen}
        listKey={screen === 'focus' ? focusMode : undefined}
        secondQuestionPage={secondQuestion.page}
        hint={mode === 'edit' && index === 0 ? t(`weeklyReview.edit.hint.${nextReviewWeekday(reviewDays, addDays(week.reviewDay, 1))}`) : null}
        isLarge={isLarge}
        onBack={isAreaPicker ? () => focusHandle.current?.closeAreas() : back}
        onClose={close}
        onSkip={isQuestion ? skip : undefined}
        footer={isAreaPicker ? null : footer}
        footerRef={continueRef}
        answerCount={autoAdvances ? 6 : undefined}
        saveError={weekly.saveError || checkIn.saveError || unsavedNotice !== null}
        actionError={screen === 'focus' ? actionError.message : null}
        saveErrorNotice={unreadNotice(weekly.saveErrorNotice, checkIn.saveErrorNotice) ?? unsavedNotice}
      >
        <TypedNumbersContext.Provider value={typedNumbers}>
          <View style={styles.body}>{renderScreen()}</View>
        </TypedNumbersContext.Provider>
      </ReviewFrame>
      <ValueCheckDialog
        visible={isAsking}
        shownValue={askedMeasure && !answers.profile.hideWeight ? measureText(t, askedMeasure.typed, measureUnitFor(askedMeasure.kind, units), i18n.language) : null}
        onConfirm={confirmMeasure}
        onChange={() => setAsking(false)}
        returnFocusRef={afterWindowRef}
      />
    </>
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
