import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { addDays } from '../../checkInAnswers'
import { alcoholCaution, focusIdeaById, pillarLabelKeys, radius, spacing, type FocusIdea } from '../../consts'
import { useFocusDays, useFocusOffer, useOnboarding, useThemeColors } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { TopBar } from '../AreaDetailScreen'
import { Toast } from '../HomeScreen'
import { AppText, PrimaryButton, SecondaryButton, TextLink } from '../OnboardingParts'
import { daysCountedLineFor, howItCountsFor, isCountedBySteps, progressLineFor, untilLineFor } from './focusDetailText'

export type FocusDetailScreenProps = {
  onBack: () => void
  // "Change focus" (the picker in change mode) and S8's "Choose a focus" (the picker on its own).
  onChange: () => void
  onChoose: () => void
  // Health information off (S9): closes to Home with no message.
  onClose: () => void
}

const progressBarHeight = 8

type Announcement = 'counted' | 'undone'

// Focus detail (docs/design/focus-detail.md): "Done today", yesterday in the morning, Undo, "Change focus". Every
// button comes from Hirao's rule with the clock of the last refresh (5.3); the screen holds no time windows.
export const FocusDetailScreen = ({ onBack, onChange, onChoose, onClose }: FocusDetailScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { healthConsent, services } = useOnboarding()
  const focusDays = useFocusDays()
  const offer = useFocusOffer()
  const [saveError, setSaveError] = useState(false)
  const announcement = useRef<Announcement | null>(null)
  const hasConsent = canCalculateScore(healthConsent)
  const language = i18n.language
  // Dates and numbers in the person's region ("Sunday 6 December" in en-GB), as area detail.
  const locale = services.region ? `${language}-${services.region}` : language
  const { status, focus, clock, week, view, days, refresh, toast, dismissToast } = focusDays

  // S9: closes at once, at open or while open.
  useEffect(() => {
    if (!hasConsent) onClose()
  }, [hasConsent, onClose])

  // 5.3: worked out again when the screen appears (the app returning to the foreground is in the hook).
  useEffect(() => {
    refresh()
  }, [refresh])

  const shown = focus.kind === 'active' ? focus : focus.kind === 'startsTomorrow' ? focus : null
  const progress = focus.kind === 'active' && week && view ? progressLineFor(t, view.done, week, clock.today) : null

  // 5.1, 5.2: the only spoken feedback after a tap, with the line after the change.
  useEffect(() => {
    if (!announcement.current || !progress) return
    const key = announcement.current === 'counted' ? 'focusDetail.announceCounted' : 'focusDetail.announceUndone'
    announcement.current = null
    AccessibilityInfo.announceForAccessibility(t(key, { progress }))
  }, [progress, view, t])

  if (!hasConsent) return null

  const write = async (action: () => Promise<void>, next: Announcement) => {
    try {
      await action()
      setSaveError(false)
      announcement.current = next
    } catch {
      setSaveError(true)
      AccessibilityInfo.announceForAccessibility(t('focusDetail.saveError'))
    }
  }

  const savedAction = toast ? focusIdeaById(toast.action) : undefined

  const frame = (testID: string, children: ReactNode) => (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="focus.detail" contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section * 3 }]}>
        <TopBar onBack={onBack} testID="focus.detail.back" />
        <View testID={testID} style={styles.section}>
          {children}
        </View>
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

  if (status === 'loading') {
    return frame(
      'focus.detail.state.loading',
      <View accessible accessibilityLabel={t('common.loading')} style={styles.centered}>
        <ActivityIndicator color={themeColors.accent} />
      </View>,
    )
  }

  if (!shown) {
    return frame(
      'focus.detail.state.noFocus',
      <>
        <AppText variant="secondary" testID="focus.detail.area">
          {t('home.focus.titleNone')}
        </AppText>
        <AppText>{t('home.focus.pick')}</AppText>
        <PrimaryButton label={t('home.focus.choose')} onPress={onChoose} testID="focus.detail.choose" />
      </>,
    )
  }

  const idea: FocusIdea = shown.idea
  const area = t(pillarLabelKeys[idea.pillar])
  const action = t(idea.labelKey)
  const isStartsTomorrow = focus.kind === 'startsTomorrow'
  const today = clock.today
  const yesterday = addDays(today, -1)
  const markable = view?.markableDays ?? []
  const undoable = view?.undoableDays ?? []
  const counted = view?.countedDays ?? []
  const countsFrom = week ? (week.countsFrom ?? week.weekStart) : today
  const showsCaution = idea.id === alcoholCaution.freeDayIdeaId && offer.alcoholCaution
  const daysLine = !isStartsTomorrow && view ? daysCountedLineFor(t, view.countedDays, locale) : null
  const fill = week && view ? Math.min(view.done, week.targetDays) / week.targetDays : 0

  const todayBlock = (() => {
    if (isStartsTomorrow || !week) return null
    if (markable.includes(today)) {
      return <PrimaryButton label={t('focusDetail.doneToday')} onPress={() => void write(() => focusDays.mark(today), 'counted')} testID="focus.detail.doneToday" />
    }
    if (!counted.includes(today)) return null
    if (isCountedBySteps(week, days, today)) return <CountedLine text={t('focusDetail.countedTodaySteps')} testID="focus.detail.state.countedTodaySteps" />
    return (
      <>
        <CountedLine text={t('focusDetail.countedToday')} testID="focus.detail.state.countedToday" />
        {undoable.includes(today) ? (
          <TextLink
            label={t('focusDetail.undo')}
            accessibilityLabel={t('focusDetail.undoTodayA11y')}
            onPress={() => void write(() => focusDays.undo(today), 'undone')}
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
        <SecondaryButton label={t('focusDetail.doneYesterday')} onPress={() => void write(() => focusDays.mark(yesterday), 'counted')} testID="focus.detail.doneYesterday" />
      )
    }
    if (!undoable.includes(yesterday)) return null
    return (
      <>
        <CountedLine text={t('focusDetail.countedYesterday')} testID="focus.detail.state.countedYesterday" />
        <TextLink
          label={t('focusDetail.undo')}
          accessibilityLabel={t('focusDetail.undoYesterdayA11y')}
          onPress={() => void write(() => focusDays.undo(yesterday), 'undone')}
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
        <View
          testID="focus.detail.bar"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.track, { backgroundColor: themeColors.ringTrack }]}
        >
          <View style={[styles.fill, { backgroundColor: themeColors.accent, width: `${fill * 100}%` }]} />
        </View>
      )}
      <AppText testID="focus.detail.progress">{isStartsTomorrow ? t('home.focus.startsTomorrow') : progress}</AppText>
      {saveError ? (
        <View accessibilityLiveRegion="polite" testID="focus.detail.state.saveError">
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
      <SecondaryButton label={t('home.focus.change')} onPress={onChange} testID="focus.detail.changeFocus" />
    </>,
  )
}

type CountedLineProps = { text: string; testID: string }

// The tick is decorative: the words carry the meaning (no colour-only state).
const CountedLine = ({ text, testID }: CountedLineProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.counted} testID={testID}>
      <Ionicons name="checkmark" size={22} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" />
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
  centered: {
    alignItems: 'center',
    padding: spacing.section,
  },
  track: {
    height: progressBarHeight,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  fill: {
    height: progressBarHeight,
  },
  counted: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.item,
    minHeight: 48,
  },
})
