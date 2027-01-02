import { healthSaveRefusalOf, type HealthSaveRefusal } from '@tothe100/platform-storage'
import { createRef, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { currentScoringConfig } from '@tothe100/core-scoring'
import { focusOn } from '../../accessibilityFocus'
import { answeredCount, askedCards, clockTimeLabel, dateOf, emptyAnswers, type CheckInPlan, type PlannedCard } from '../../checkInAnswers'
import { largeTextFontScale, spacing } from '../../consts'
import { newNotice, TypedNumbersContext, unreadNotice, useCheckIn, useLeaveInFront, useLeaveRefused, useOnboarding, useReducedMotion, useSaveOnAppLeave, useScreenReaderEnabled, useThemeColors, useTypedNumbers, type Notice } from '../../hooks'
import { DrinksCard, ExtrasRow, FoodCard, MoodCard, SleepCard, SmokeFreeCard, type CardProps } from '../CheckInCards'
import { dateFormat, localeFor } from '../../locale'
import { FieldScrollView } from '../FieldScrollView'
import { LogNotSavedMessage, Toast } from '../HomeScreen'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { NotSavedLine, type RefusedSave } from '../NotSaved'
import { CatchUpCard } from '../WeeklyReviewScreen'

export type CheckInSheetProps = {
  // Answers are saved on tap, and a number still being typed just before closing, so closing never loses anything.
  onClose: () => void
  // The day's first Done: the finished screen takes this one's place. Every other way out is `onClose`.
  onFinished: () => void
  onNeedHelp: () => void
  // Snap or say from the Food card ("choose") or the Drinks card microphone ("voice").
  onSnapOrSay?: (mode: 'choose' | 'voice') => void
  // Goes up by one for each "Choose foods instead" on Snap or say (MF-13): the sheet lands on the Food card, the one
  // the plan shows (yesterday's before 12:00 while it is still open, otherwise today's). Answers are untouched.
  focusFoodRequest?: number
}

// `locale` comes from localeFor (language plus the phone's region), as on Home and the weekly review (RF-103).
const formatDay = (locale: string, day: string) =>
  dateFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(day))

// The daily check-in (docs/design/daily-check-in.md 1.0) as a full-screen sheet opened from Home.
export const CheckInSheet = (props: CheckInSheetProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { status, retry, moveLogNotSavedToHome } = useCheckIn()
  useEffect(() => moveLogNotSavedToHome, [moveLogNotSavedToHome])

  if (status === 'ready') return <CheckInSheetContent {...props} />
  return (
    <View testID="checkIn.sheet" style={[styles.centered, { backgroundColor: themeColors.background }]} accessibilityLiveRegion="polite">
      {status === 'loading' ? (
        <>
          <ActivityIndicator color={themeColors.accent} />
          <AppText>{t('common.loading')}</AppText>
        </>
      ) : (
        <>
          <StatusMessage text={t('checkIn.loadError')} testID="checkIn.sheet.state.error" />
          <PrimaryButton label={t('common.tryAgain')} onPress={retry} testID="checkIn.sheet.tryAgain" />
          <TextLink label={t('common.close')} onPress={props.onClose} testID="checkIn.sheet.close" />
        </>
      )}
    </View>
  )
}

// Of one answer: stored, failed, or refused by the health agreement and why.
type AnswerResult = boolean | HealthSaveRefusal

const CheckInSheetContent = ({ onClose, onFinished, onNeedHelp, onSnapOrSay, focusFoodRequest = 0 }: CheckInSheetProps) => {
  const { t, i18n } = useTranslation()
  const { services } = useOnboarding()
  const locale = localeFor(i18n.language, services.region)
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const checkIn = useCheckIn()
  const isScreenReaderOn = useScreenReaderEnabled()
  const isReducedMotion = useReducedMotion()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  // Made once when the sheet opens: answers go to the day each card showed, even across 04:00 or 12:00.
  const [plan] = useState<CheckInPlan>(() => checkIn.planNow())
  const [wasDoneAtOpen] = useState(checkIn.isDone)
  // On the onboarding day screen 8's answers are already in place and can be changed (4.3, MF-15).
  const [hadOnboardingAnswersAtOpen] = useState(() => plan.isOnboardingDay && answeredCount(plan, checkIn.answersFor) > 0)
  const [showsNothingAnswered, setShowsNothingAnswered] = useState(false)
  const [footerHeight, setFooterHeight] = useState(0)
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const cardTops = useRef<number[]>([])
  const movedOn = useRef<{ index: number; at: number } | null>(null)
  const headerRefs = useMemo(() => plan.cards.map(() => createRef<ViewInstance>()), [plan])
  const footerLineRef = useRef<ViewInstance | null>(null)

  const typedNumbers = useTypedNumbers()
  useSaveOnAppLeave(typedNumbers)
  const { leave: leaveInFront, openOnTop, isInFront } = useLeaveInFront()
  const { leave, tellOnClose, isClosed } = useLeaveRefused(leaveInFront)
  const isFinishing = useRef(false)
  const isClosing = useRef(false)
  // True: the weekly question's.
  const runningSaves = useRef(new Map<Promise<AnswerResult>, boolean>())
  const failedSaves = useRef({ card: 0, catchUp: 0 })
  const [catchUpError, setCatchUpError] = useState<Notice | null>(null)
  // A card's answer failed just before Done, and a later one worked and took `checkIn.saveError` away. Until the next answer.
  const [unsavedNotice, setUnsavedNotice] = useState<Notice | null>(null)
  // The health agreement refused alcohol, smoke-free or the weekly question (RF-250). Until the next answer.
  const [refused, setRefused] = useState<RefusedSave | null>(null)
  // A reason nobody has seen yet: a failed save's line is in its place, or Done is waiting. It is kept until the line or the
  // next page says it.
  const untold = useRef<HealthSaveRefusal | null>(null)
  const tellUntold = () => {
    if (untold.current) tellOnClose(untold.current)
    untold.current = null
  }
  const onSaving = (saving: Promise<boolean>, isCatchUp = false): Promise<AnswerResult> => {
    setRefused(null)
    setUnsavedNotice(null)
    const result = saving.catch((error: unknown): AnswerResult => healthSaveRefusalOf(error) ?? false)
    runningSaves.current.set(result, isCatchUp)
    void result.then((outcome) => {
      runningSaves.current.delete(result)
      if (outcome === false) failedSaves.current[isCatchUp ? 'catchUp' : 'card'] += 1
      if (typeof outcome === 'string') untold.current = outcome
      // Saved by leaving the page: the next page says it. At Done `finishOnce` does.
      if (isClosing.current || isClosed()) tellUntold()
      // Once for several quick taps.
      else if (!isFinishing.current && runningSaves.current.size === 0) showUntold()
    })
    return result
  }
  const showUntold = () => {
    if (untold.current) setRefused({ refusedAs: untold.current, notice: newNotice() })
  }
  const onCatchUpSaving = (saving: Promise<boolean>) =>
    void onSaving(saving, true).then((outcome) => setCatchUpError(outcome === false ? newNotice() : null))

  const hasSaveError = checkIn.saveError || catchUpError !== null || unsavedNotice !== null
  const isLineShown = refused !== null && !hasSaveError
  useEffect(() => {
    if (isLineShown) untold.current = null
  }, [isLineShown, refused])

  // Android Back: only the typed number is saved here. The system still closes the sheet, or a screen on top of it.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isInFront()) {
        isClosing.current = true
        if (untold.current) tellOnClose(untold.current)
      }
      typedNumbers.saveAll()
      return false
    })
    return () => subscription.remove()
  }, [isInFront, tellOnClose, typedNumbers])

  const close = () => {
    isClosing.current = true
    tellUntold()
    typedNumbers.saveAll()
    leave(onClose)
  }

  const answered = answeredCount(plan, checkIn.answersFor)
  const total = askedCards(plan, checkIn.answersFor).length
  const answersFor = (day: string) => checkIn.answersFor(day) ?? emptyAnswers

  // After a single-answer card, the next card's title comes to the top. A jump with reduced motion; with a screen
  // reader on the list never scrolls by itself and focus moves to the next title instead.
  const moveOn = (index: number) => {
    const next = index + 1
    if (next >= plan.cards.length) return
    if (isScreenReaderOn) {
      const ref = headerRefs[next]
      if (ref) focusOn(ref)
      return
    }
    const top = cardTops.current[next]
    if (top !== undefined) scrollRef.current?.scrollTo({ y: top, animated: !isReducedMotion })
    movedOn.current = { index: next, at: Date.now() }
  }
  // The answered card changes height in the same tap (Sleep's answers become one line, "Clear" comes at large text), so the next
  // card's place is only right after that layout. A card that moves later (a list opened) doesn't scroll the screen.
  const settleMoveOn = (index: number, top: number) => {
    const moved = movedOn.current
    if (moved?.index !== index) return
    movedOn.current = null
    if (Date.now() - moved.at < layoutSettleMs) scrollRef.current?.scrollTo({ y: top, animated: !isReducedMotion })
  }

  // MF-13: land on the Food card. Its top may not be known yet (the sheet just opened), so the request waits for the
  // card's layout. A jump, not an animation: the user asked to be there. With a screen reader, focus goes to its title.
  const foodIndex = plan.cards.findIndex((planned) => planned.card === 'food')
  const isFoodFocusPending = useRef(false)
  const showFoodCard = () => {
    if (!isFoodFocusPending.current) return
    if (foodIndex < 0) {
      isFoodFocusPending.current = false
      return
    }
    if (isScreenReaderOn) {
      const ref = headerRefs[foodIndex]
      if (ref) focusOn(ref)
      isFoodFocusPending.current = false
      return
    }
    const top = cardTops.current[foodIndex]
    if (top === undefined) return
    scrollRef.current?.scrollTo({ y: top, animated: false })
    isFoodFocusPending.current = false
  }
  useEffect(() => {
    if (focusFoodRequest <= 0) return
    isFoodFocusPending.current = true
    showFoodCard()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request starts this; showFoodCard is the one of this render
  }, [focusFoodRequest])

  // A second tap while Done is saving does nothing, or it would count as a later Done.
  const onDone = async () => {
    typedNumbers.saveAll()
    if (isFinishing.current) return
    isFinishing.current = true
    try {
      await finishOnce()
    } finally {
      isFinishing.current = false
    }
  }

  // Every save still running can keep the sheet open, also one that starts during the wait. One that failed earlier can't: its
  // line is on screen already.
  const areRunningSaved = async (before: typeof failedSaves.current) => {
    while (runningSaves.current.size > 0) await Promise.all(runningSaves.current.keys())
    const isCatchUpFailed = failedSaves.current.catchUp > before.catchUp
    const isCardFailed = failedSaves.current.card > before.card
    // Also when the second of two numbers was saved after the first one failed.
    if (isCatchUpFailed) setCatchUpError((current) => current ?? newNotice())
    if (isCardFailed) setUnsavedNotice(newNotice())
    return !isCatchUpFailed && !isCardFailed
  }

  // Kept when an answer fails after the day was marked as done: the next "Done" still opens the finished page.
  const isFirstDone = useRef(false)
  const finishOnce = async () => {
    // Refused earlier, with its line still here: nothing was changed after it.
    const isSaidHere = isLineShown && runningSaves.current.size === 0
    setUnsavedNotice(null)
    // From here on, also one that fails while the day is being marked as done.
    const failedBefore = { ...failedSaves.current }
    if (!(await areRunningSaved(failedBefore))) return
    try {
      const finished = await checkIn.finish(plan)
      if (finished) {
        if (finished === 'firstDone') isFirstDone.current = true
        // Changed while the day was marked as done.
        if (!(await areRunningSaved(failedBefore))) return
        // A refused one can't: it would be refused each time. The next page says it, without "Changes saved.".
        const isRefused = untold.current !== null
        tellUntold()
        leave(() => {
          if (isFirstDone.current) {
            onFinished()
            return
          }
          // Only now: Home's toast goes away by itself, also while another screen is on top.
          if (!isRefused && !isSaidHere) checkIn.showToast('changesSaved')
          onClose()
        })
        return
      }
      // Done is never disabled: with nothing answered it says what to do and moves focus to that line.
      setShowsNothingAnswered(true)
      showUntold()
      if (isInFront()) focusOn(footerLineRef)
    } catch {
      // The save error line is shown from checkIn.saveError; the sheet stays open.
    }
  }

  const renderCard = (planned: PlannedCard, index: number) => {
    const cardProps: CardProps = {
      answers: answersFor(planned.day),
      day: planned.day,
      locale,
      onAnswer: (change) => {
        setShowsNothingAnswered(false)
        void onSaving(checkIn.answer(planned.day, change))
      },
      onFinished: () => moveOn(index),
      dayTag: planned.isYesterday ? t('checkIn.dayTag.yesterday', { date: formatDay(locale, planned.day) }) : undefined,
      onLayout: (event) => {
        cardTops.current[index] = event.nativeEvent.layout.y
        settleMoveOn(index, event.nativeEvent.layout.y)
        if (index === foodIndex) showFoodCard()
      },
      headerRef: headerRefs[index],
      // Neither the button nor the microphone in a build that can't read a meal.
      onSnapOrSay: (services.canReadMeals ?? true) && onSnapOrSay ? (mode) => openOnTop(() => onSnapOrSay(mode)) : undefined,
    }
    switch (planned.card) {
      case 'sleep':
        return <SleepCard key="sleep" {...cardProps} />
      case 'mood':
        return <MoodCard key="mood" {...cardProps} onNeedHelp={() => openOnTop(onNeedHelp)} />
      case 'drinks':
        return <DrinksCard key="drinks" {...cardProps} />
      case 'food':
        return <FoodCard key="food" {...cardProps} />
      case 'smokeFree':
        return <SmokeFreeCard key="smokeFree" {...cardProps} />
    }
  }

  const editHint = !wasDoneAtOpen && !hadOnboardingAnswersAtOpen
    ? null
    : plan.isMorning
      ? t('checkIn.editHintMorning', { time: clockTimeLabel(i18n.language, currentScoringConfig.checkIn.morningUntil) })
      : t('checkIn.editHint')

  const titles = (
    <View style={isLarge ? styles.scrollingTitles : styles.titles}>
      <AppText variant="title">{t('checkIn.sheet.title')}</AppText>
      <AppText variant="secondary">{formatDay(locale, plan.checkInDay)}</AppText>
      {editHint ? <AppText variant="secondary">{editHint}</AppText> : null}
    </View>
  )

  // It ends above the keyboard. At large text the titles scroll with the cards, or no room is left for the number field
  // of the weekly review's question (RF-167).
  return (
    <KeyboardAvoidingView behavior="padding" testID="checkIn.sheet" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={[styles.header, isLarge && styles.headerLarge]}>
        {isLarge ? null : titles}
        <TextLink
          label={t('common.close')}
          accessibilityLabel={t('checkIn.sheet.closeA11yLabel')}
          onPress={close}
          isFlush
          testID="checkIn.sheet.close"
        />
      </View>
      <FieldScrollView scrollRef={scrollRef} contentContainerStyle={styles.content} testID="checkIn.sheet.scroll">
        {isLarge ? titles : null}
        {plan.cards.map(renderCard)}
        {/* Weekly review 12.1: a skipped review's question, after the last card and before Extras; not counted. */}
        <TypedNumbersContext.Provider value={typedNumbers}>
          <CatchUpCard isLarge={isLarge} onSaving={onCatchUpSaving} />
        </TypedNumbersContext.Provider>
        {plan.showsExtras ? (
          <ExtrasRow
            answers={answersFor(plan.checkInDay)}
            onAnswer={(change) => void onSaving(checkIn.answer(plan.checkInDay, change))}
          />
        ) : null}
      </FieldScrollView>
      {checkIn.logNotSaved?.place === 'checkInSheet' ? (
        <LogNotSavedMessage
          notice={checkIn.logNotSaved.notice}
          refusedAs={checkIn.logNotSaved.refusedAs}
          onClose={checkIn.dismissLogNotSaved}
          testID="checkIn.logNotSaved"
          closeTestID="checkIn.logNotSaved.close"
        />
      ) : null}
      <View
        onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
        style={[styles.footer, { paddingBottom: insets.bottom + spacing.card, borderColor: themeColors.divider }]}
      >
        {hasSaveError ? (
          <StatusMessage text={t('checkIn.saveError')} notice={unreadNotice(checkIn.saveErrorNotice, catchUpError) ?? unsavedNotice} testID="checkIn.footer.saveError" />
        ) : refused ? (
          <NotSavedLine refused={refused} />
        ) : null}
        <PrimaryButton label={t('common.done')} onPress={() => void onDone()} testID="checkIn.footer.done" />
        <View ref={footerLineRef} accessible accessibilityLiveRegion="polite" testID="checkIn.footer.answeredCount">
          {showsNothingAnswered && answered === 0 ? (
            <AppText variant="secondary" isCentred>{t('checkIn.nothingAnswered')}</AppText>
          ) : (
            <AppText variant="secondary" isCentred accessibilityLabel={t('checkIn.progressA11yLabel', { answered, total })}>
              {t('checkIn.progress', { answered, total })}
            </AppText>
          )}
        </View>
      </View>
      {/* "Saved to today." after a Snap or say log started from a card here: drawn on this sheet, above the footer,
          because Home (where the other toasts show) is under it. */}
      {checkIn.toast === 'snapSaved' && checkIn.toastPlace === 'checkInSheet' ? (
        <Toast text={t('snap.saved')} onHide={checkIn.dismissToast} bottom={footerHeight + spacing.item} testID="checkIn.toast.snapSaved" />
      ) : null}
    </KeyboardAvoidingView>
  )
}

// How long after a card is answered the next card's new place still counts as part of that tap.
const layoutSettleMs = 500

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.screenPadding,
    gap: spacing.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: spacing.item,
  },
  headerLarge: {
    justifyContent: 'flex-end',
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  scrollingTitles: {
    gap: 2,
  },
  content: {
    padding: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.cardGap,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    gap: spacing.item,
    borderTopWidth: 1,
  },
})
