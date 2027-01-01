import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ScrollView, StyleSheet, View, type TextInstance, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusRef } from '../../accessibilityFocus'
import { addDays } from '../../checkInAnswers'
import { alcoholCaution, focusIdeaById, pillarLabelKeys, radius, spacing, typography, type FocusIdea } from '../../consts'
import { useCheckIn, useFocusDays, useFocusOffer, useLeaveInFront, useLeaveRefused, useOnboarding, useThemeColors } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { Toast } from '../HomeScreen'
import { AppText, PrimaryButton, ProgressBar, SecondaryButton, TextLink } from '../OnboardingParts'
import { OnboardingStorageErrorView } from '../OnboardingProvider'
import { SmallIcon } from '../SmallIcon'
import { TopBar } from '../TopBar'
import { daysCountedLineFor, howItCountsFor, isCountedBySteps, progressLineFor, untilLineFor } from './focusDetailText'

export type FocusDetailScreenProps = {
  onBack: () => void
  // "Change focus" (the picker in change mode) and S8's "Choose a focus" (the picker on its own).
  onChange: () => void
  onChoose: () => void
  // Health information off (S9), or setup not finished: closes to Home with no message.
  onClose: () => void
}

const progressBarHeight = 8
// S11: the skeleton alone for the first second, then "Loading…" under it.
const loadingTextDelayMs = 1000

// What to say after a Done or Undo, and where screen-reader focus goes then (5.1). 5.1, 5.2: when the control focus
// should go to is not on the screen, focus goes to the progress line (E), the fallback of focusOn.
type Announcement = { kind: 'counted' | 'undone'; focusTo: FocusRef }

// Focus detail (docs/design/focus-detail.md): "Done today", yesterday in the morning, Undo, "Change focus". Every
// button comes from Hirao's rule with the clock of the last refresh (5.3); the screen holds no time windows.
export const FocusDetailScreen = ({ onBack, onChange, onChoose, onClose }: FocusDetailScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { status: onboardingStatus, completed, healthConsent, services } = useOnboarding()
  const focusDays = useFocusDays()
  const offer = useFocusOffer()
  const { status: checkInStatus } = useCheckIn()
  // Goes up by one for each failed save, so a second failure moves focus to the line again; 0 = no error (S13).
  const [saveErrors, setSaveErrors] = useState(0)
  const announcement = useRef<Announcement | null>(null)
  const doneTodayRef = useRef<ViewInstance>(null)
  const countedTodayRef = useRef<ViewInstance>(null)
  const doneYesterdayRef = useRef<ViewInstance>(null)
  const countedYesterdayRef = useRef<ViewInstance>(null)
  const saveErrorRef = useRef<ViewInstance>(null)
  const progressRef = useRef<TextInstance>(null)
  // RF-205: a link can start the app here. Until the answers are read, setup looks unfinished and the agreement not given.
  // Home sends someone in the middle of setup back to their step.
  const mustClose = onboardingStatus === 'ready' && (!completed || !canCalculateScore(healthConsent))
  const language = i18n.language
  // Dates and numbers in the person's region ("Sunday 6 December" in en-GB), as area detail.
  const locale = services.region ? `${language}-${services.region}` : language
  // Closes once, and never the picker on top of it.
  const { leave: leaveInFront, openOnTop } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const back = useCallback(() => leave(onBack), [leave, onBack])
  const { status, focus, clock, week, view, days, refresh, toast, dismissToast } = focusDays

  // S9: closes at once, at open or while open.
  useEffect(() => {
    if (mustClose) leave(onClose)
  }, [leave, mustClose, onClose])

  // 5.3: worked out again when the screen appears (the app returning to the foreground is in the hook).
  useEffect(() => {
    refresh()
  }, [refresh])

  const shown = focus.kind === 'active' ? focus : focus.kind === 'startsTomorrow' ? focus : null
  const progress = focus.kind === 'active' && week && view ? progressLineFor(t, view.done, week, clock.today) : null

  // 5.1, 5.2: the only spoken feedback after a tap, with the line after the change. Focus then moves to what took the
  // tapped control's place: "Counted for today" after Done today, "Done today" after its Undo (5.1), and the same for
  // yesterday (5.2). Focus moves a frame after the announcement, so VoiceOver doesn't cut it off (as the check-in).
  useEffect(() => {
    const next = announcement.current
    if (!next || !progress) return undefined
    const key = next.kind === 'counted' ? 'focusDetail.announceCounted' : 'focusDetail.announceUndone'
    announcement.current = null
    AccessibilityInfo.announceForAccessibility(t(key, { progress }))
    const frame = focusOn(next.focusTo, progressRef)
    return () => cancelAnimationFrame(frame)
  }, [progress, view, t])

  // S13: the save error line is announced and takes focus.
  useEffect(() => {
    if (saveErrors === 0) return undefined
    const frame = focusOn(saveErrorRef, progressRef)
    return () => cancelAnimationFrame(frame)
  }, [saveErrors])

  if (onboardingStatus === 'error') return <OnboardingStorageErrorView />
  if (mustClose) return null

  const write = async (action: () => Promise<boolean | void>, next: Announcement) => {
    // Set before the write, so the announcement is there whenever the new state renders.
    announcement.current = next
    try {
      // False: the focus was deleted meanwhile. Nothing to read out, now or with a later change (RF-165).
      if ((await action()) === false) announcement.current = null
      setSaveErrors(0)
    } catch (error) {
      announcement.current = null
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs) {
        leaveRefused(refusedAs, onClose)
        return
      }
      setSaveErrors((count) => count + 1)
      AccessibilityInfo.announceForAccessibility(t('focusDetail.saveError'))
    }
  }

  const savedAction = toast ? focusIdeaById(toast.action) : undefined

  const frame = (testID: string, children: ReactNode) => (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="focus.detail" contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section * 3 }]}>
        <TopBar onBack={back} testID="focus.detail.back">
          <View testID={testID} style={styles.section}>
            {children}
          </View>
        </TopBar>
      </ScrollView>
      {toast ? (
        <Toast
          text={t(toast.next ? 'focusDetail.nextSavedToast' : 'pillar.detail.focusSavedToast', { action: savedAction ? t(savedAction.labelKey) : '' })}
          onHide={dismissToast}
          testID="home.toast.focusSaved"
        />
      ) : null}
    </View>
  )

  if (status === 'error') {
    return frame(
      'focus.detail.state.loadError',
      <>
        <AppText>{t('focusDetail.loadError')}</AppText>
        <SecondaryButton label={t('common.tryAgain')} onPress={focusDays.retry} testID="focus.detail.tryAgain" />
      </>,
    )
  }

  // RF-146, RF-147: the note needs the drinks answers and the logged alcohol; if it came later, it would push "Done today"
  // down under a finger. The logs are read after the check-ins, so after a failed check-in read there is no wait for them.
  const isLoadingDrinks = checkInStatus === 'loading' || (checkInStatus === 'ready' && offer.isLoadingAlcoholLogs)
  const isWaitingForDrinks = shown?.idea.id === alcoholCaution.freeDayIdeaId && isLoadingDrinks
  if (status === 'loading' || isWaitingForDrinks) return frame('focus.detail.state.loading', <LoadingSkeleton />)

  if (!shown) {
    return frame(
      'focus.detail.state.noFocus',
      <>
        <AppText variant="secondary" testID="focus.detail.area">
          {t('home.focus.titleNone')}
        </AppText>
        <AppText>{t('home.focus.pick')}</AppText>
        <PrimaryButton label={t('home.focus.choose')} onPress={() => openOnTop(onChoose)} testID="focus.detail.choose" />
      </>,
    )
  }

  const idea: FocusIdea = shown.idea
  const area = t(pillarLabelKeys[idea.pillar])
  const action = t(idea.labelKey)
  const isStartsTomorrow = focus.kind === 'startsTomorrow'
  const isWeekSaved = focus.kind === 'active' && focus.isWeekSaved
  const today = clock.today
  const yesterday = addDays(today, -1)
  const markable = isWeekSaved ? [] : (view?.markableDays ?? [])
  const undoable = isWeekSaved ? [] : (view?.undoableDays ?? [])
  const counted = view?.countedDays ?? []
  const countsFrom = week ? (week.countsFrom ?? week.weekStart) : today
  // RF-146: whenever the idea would not be offered to this person now, unknown days included, and days another phone can still change (RF-267).
  const showsCaution = idea.id === alcoholCaution.freeDayIdeaId && offer.showsAlcoholFreeDayNote
  const daysLine = !isStartsTomorrow && view ? daysCountedLineFor(t, view.countedDays, locale) : null
  const fill = week && view ? Math.min(view.done, week.targetDays) / week.targetDays : 0

  const todayBlock = (() => {
    if (isStartsTomorrow || !week) return null
    if (markable.includes(today)) {
      return (
        <PrimaryButton
          ref={doneTodayRef}
          label={t('focusDetail.doneToday')}
          onPress={() => void write(() => focusDays.mark(today), { kind: 'counted', focusTo: countedTodayRef })}
          testID="focus.detail.doneToday"
        />
      )
    }
    if (!counted.includes(today)) return null
    if (isCountedBySteps(week, days, today)) {
      return <CountedLine ref={countedTodayRef} text={t('focusDetail.countedTodaySteps')} testID="focus.detail.state.countedTodaySteps" />
    }
    return (
      <>
        <CountedLine ref={countedTodayRef} text={t('focusDetail.countedToday')} testID="focus.detail.state.countedToday" />
        {undoable.includes(today) ? (
          <TextLink
            label={t('focusDetail.undo')}
            accessibilityLabel={t('focusDetail.undoTodayA11y')}
            onPress={() => void write(() => focusDays.undo(today), { kind: 'undone', focusTo: doneTodayRef })}
            testID="focus.detail.undoToday"
          />
        ) : null}
      </>
    )
  })()

  // 5.2: only in the morning window, and only when yesterday is inside this focus's range.
  const yesterdayBlock = (() => {
    if (isStartsTomorrow || !week || !clock.inMorningWindow || yesterday < countsFrom) return null
    if (markable.includes(yesterday)) {
      return (
        <SecondaryButton
          ref={doneYesterdayRef}
          label={t('focusDetail.doneYesterday')}
          onPress={() => void write(() => focusDays.mark(yesterday), { kind: 'counted', focusTo: countedYesterdayRef })}
          testID="focus.detail.doneYesterday"
        />
      )
    }
    if (!undoable.includes(yesterday)) return null
    return (
      <>
        <CountedLine ref={countedYesterdayRef} text={t('focusDetail.countedYesterday')} testID="focus.detail.state.countedYesterday" />
        <TextLink
          label={t('focusDetail.undo')}
          accessibilityLabel={t('focusDetail.undoYesterdayA11y')}
          onPress={() => void write(() => focusDays.undo(yesterday), { kind: 'undone', focusTo: doneYesterdayRef })}
          testID="focus.detail.undoYesterday"
        />
      </>
    )
  })()

  return frame(
    isStartsTomorrow ? 'focus.detail.state.startsTomorrow' : 'focus.detail.state.active',
    <>
      <View accessible accessibilityRole="header" accessibilityLabel={t('focusDetail.headerA11y', { area, action })} style={styles.header}>
        <AppText variant="secondary" testID="focus.detail.area">
          {t('home.focus.title', { area })}
        </AppText>
        <AppText variant="title" testID="focus.detail.action">
          {action}
        </AppText>
      </View>
      {showsCaution ? (
        <AppText variant="secondary" testID="focus.detail.alcoholCaution">
          {t('focusDetail.alcoholCaution')}
        </AppText>
      ) : null}
      {isStartsTomorrow ? null : (
        <ProgressBar share={fill} testID="focus.detail.bar" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      )}
      <AppText ref={progressRef} testID="focus.detail.progress">{isStartsTomorrow ? t('home.focus.startsTomorrow') : progress}</AppText>
      {saveErrors > 0 ? (
        <View ref={saveErrorRef} accessible testID="focus.detail.state.saveError">
          <AppText>{t('focusDetail.saveError')}</AppText>
        </View>
      ) : null}
      {todayBlock}
      {yesterdayBlock}
      <AppText variant="secondary" testID="focus.detail.howItCounts">
        {howItCountsFor(t, idea, locale)}
      </AppText>
      {!isStartsTomorrow && week ? (
        <AppText variant="secondary" testID="focus.detail.until">
          {untilLineFor(t, week.lastDay, locale)}
        </AppText>
      ) : null}
      {daysLine ? (
        <AppText variant="secondary" testID="focus.detail.daysCounted">
          {daysLine}
        </AppText>
      ) : null}
      <SecondaryButton label={t('home.focus.change')} onPress={() => openOnTop(onChange)} testID="focus.detail.changeFocus" />
    </>,
  )
}

// S11: a still skeleton of B-E (no shimmer, so nothing to turn off for reduced motion) and no spinner; "Loading…"
// shows under it after a second. A screen reader hears "Loading…" from the start.
const LoadingSkeleton = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [showsText, setShowsText] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShowsText(true), loadingTextDelayMs)
    return () => clearTimeout(timer)
  }, [])

  const fill = { backgroundColor: themeColors.surface }
  return (
    <View accessible accessibilityLabel={t('common.loading')} accessibilityState={{ busy: true }} style={styles.section} testID="focus.detail.loading">
      <View style={[styles.skeletonLine, styles.skeletonArea, fill]} />
      <View style={[styles.skeletonLine, styles.skeletonAction, fill]} />
      <View style={[styles.track, fill]} />
      <View style={[styles.skeletonLine, styles.skeletonProgress, fill]} />
      {showsText ? (
        <AppText variant="secondary" testID="focus.detail.loadingText">
          {t('common.loading')}
        </AppText>
      ) : null}
    </View>
  )
}

type CountedLineProps = { text: string; testID: string; ref?: RefObject<ViewInstance | null> }

// The tick is decorative: the words carry the meaning (no colour-only state). One element for a screen reader, so
// focus can land on it after "Done today" (5.1).
const CountedLine = ({ text, testID, ref }: CountedLineProps) => {
  const themeColors = useThemeColors()
  return (
    <View ref={ref} accessible style={styles.counted} testID={testID}>
      <SmallIcon name="checkmark" size={22} color={themeColors.text} />
      <AppText>{text}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.card,
  },
  section: {
    gap: spacing.card,
  },
  header: {
    gap: spacing.item,
  },
  skeletonLine: {
    borderRadius: 4,
  },
  skeletonArea: {
    height: typography.secondary,
    width: '50%',
  },
  skeletonAction: {
    height: typography.sectionTitle,
    width: '80%',
  },
  skeletonProgress: {
    height: typography.body,
    width: '35%',
  },
  track: {
    height: progressBarHeight,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  counted: {
    flexDirection: 'row',
    alignItems: 'center',
    alignContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.item,
    minHeight: 48,
  },
})
