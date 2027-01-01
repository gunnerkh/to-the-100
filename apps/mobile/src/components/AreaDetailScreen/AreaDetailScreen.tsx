import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { notSavedToast } from '../../notSavedToast'
import { currentScoringConfig, type PillarId, type PillarResult } from '@tothe100/core-scoring'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ActivityIndicator, Platform, ScrollView, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusRef } from '../../accessibilityFocus'
import {
  areaCardFor,
  areaStateFor,
  configParts,
  nextStepFor,
  shownParts,
  sourcesFor,
  type AreaQuitPlan,
  type AreaState,
  type CurrentFocus,
  type NextFocus,
  type ScoreSource,
  type SourceId,
} from '../../areaDetail'
import { isSavedNotMeasured, savedLineFor } from '../../areasToAdd'
import { addDays } from '../../checkInAnswers'
import { noConnectStepReturn, type ConnectStepReturn } from '../../connectStepReturn'
import { alcoholCaution, focusIdeaById, focusTargetDays, isPillarId, largeTextFontScale, levelLabelKeys, longTitleMaxFontSizeMultiplier, pillarLabelKeys, spacing, who5Enabled, type FocusIdea } from '../../consts'
import { focusSlotFor, focusTodayFor, isPickForNextWeek, isSameFocusSlot } from '../../focusDays'
import { useActionError, useAreaAnswers, useCheckIn, useFocusOffer, useIdeaGone, useMeasureLines, useOnboarding, useOptionalFocusDays, useOptionalQuitPlan, useOptionalWeeklyReview, useReviewDays, useSavedReadings, useThemeColors, useTitleFocusAfterAnswer, useTitleFocusWithoutStep, type SaveBloodSugarChoice } from '../../hooks'
import { quitDateLabel, quitPhaseFor, quitProductFor } from '../../quitPlan'
import { currentFocusFor, isFocusShown, isOfferedIdea, runningFocusRows } from '../../weeklyReview'
import { localeFor } from '../../locale'
import { monthYear } from '../../monthYear'
import type { PastReadingsStore } from '../../pastReadings'
import { hasSavedReadings, isReadingCurrent, noSavedReadings, unansweredReadingOf } from '../../savedReadings'
import { LevelPill, Toast } from '../HomeScreen'
import { AppText, SecondaryButton } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { dataListFor, dayAndMonth, formattersFor, joinList, mediumDate } from './areaFormat'
import { ChangeFocusSheet } from './ChangeFocusSheet'
import { FoodCarriedLine } from './FoodCarriedLine'
import { NextStepCard } from './NextStepCard'
import { AreaLinks, PointsSection } from './PointsSection'
import { AreaLoadError } from './AreaLoadError'
import { AreaPicture } from './AreaPicture'
import type { OpenAreaLink, OpenHealthScreen } from './types'
import { ReadingsWhatCounts } from './ReadingsWhatCounts'
import { WhatCountsSection, type WhatCountsSectionProps } from './WhatCountsSection'
import { WheelchairCard } from './WheelchairCard'
import { YourDataSection } from './YourDataSection'

export type AreaDetailScreenProps = {
  pillar: PillarId
  onOpen: OpenAreaLink
  onBack: () => void
  // The page comes back into view after the Connect step or Connected data: focus goes to the link that opened it, else the title.
  connectStepReturn?: ConnectStepReturn
  // The readings with their values, for Health numbers. Without it the rows show no value.
  openReadingsStore?: () => Promise<PastReadingsStore>
  // "Leave blood sugar out of my score" and back. Without it the link isn't there.
  leaveOutBloodSugar?: SaveBloodSugarChoice
}

const sourceKeys = {
  checkIns: 'pillar.source.checkIns',
  weeklyReview: 'pillar.source.weeklyReview',
  answers: 'pillar.source.answers',
  readings: 'pillar.source.readings',
} as const

const levelKeyFor = (pillar: PillarResult) => (pillar.level in levelLabelKeys ? levelLabelKeys[pillar.level as keyof typeof levelLabelKeys] : null)

// Area detail (docs/design/pillar-detail.md): next step first, numbers last. Everything comes from the stored score
// the Home card uses, so the two never disagree.
export const AreaDetailScreen = ({ pillar: pillarId, onOpen, onBack, connectStepReturn = noConnectStepReturn, openReadingsStore, leaveOutBloodSugar }: AreaDetailScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const checkIn = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const { answers, services } = useOnboarding()
  const offer = useFocusOffer()
  const areaAnswers = useAreaAnswers()
  const measureLines = useMeasureLines()
  const saved = useSavedReadings()
  const savedReadings = saved?.readings ?? noSavedReadings
  const focusDays = useOptionalFocusDays()
  const [pendingIdea, setPendingIdea] = useState<FocusIdea | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const titleRef = useRef<ViewInstance>(null)
  const makeFocusRef = useRef<ViewInstance>(null)
  const actionError = useActionError()
  const isChecking = useRef(false)
  const connectLink = useRef<FocusRef | null>(null)
  const openHealth: OpenHealthScreen = (to, link) => {
    connectLink.current = link
    onOpen({ to })
  }
  useEffect(() => {
    if (connectStepReturn.count === 0) return undefined
    const link = connectStepReturn.openedFrom === 'link' ? connectLink.current : null
    const frame = focusOn(link ?? titleRef, titleRef)
    return () => cancelAnimationFrame(frame)
  }, [connectStepReturn])

  const language = i18n.language
  const locale = localeFor(language, services.region)
  const area = t(pillarLabelKeys[pillarId])
  const today = checkIn.checkInDay
  const format = formattersFor(t, locale)

  const score = checkIn.score
  const pillar = score.status === 'ready' ? (score.result.pillars.find((entry) => entry.id === pillarId) ?? null) : null
  const input = score.status === 'ready' ? (score.input ?? null) : null
  const scoreDay = (score.status === 'ready' ? score.day : undefined) ?? today
  // Also waits for the stored answers, and Alcohol for the logged alcohol: its next step and safety note depend on it
  // (RF-147). Body waits for the weekly answers: until they are read, the low-weight protection hides its idea. After a
  // failed read it doesn't wait.
  const isWaiting = (pillarId === 'alcohol' && offer.isLoadingAlcoholLogs) || (pillarId === 'body' && weekly?.status === 'loading')
  // The weekly answers couldn't be read, so an area they fill in may have a saved answer. A measured one shows its level.
  const hasUnreadAnswers = weekly?.status === 'error' && pillar?.measured === false && areaAnswers.isUnread(pillarId)
  const source: ScoreSource =
    score.status === 'noConsent'
      ? { status: 'noConsent' }
      : checkIn.status === 'error' || (pillarId === 'healthNumbers' && saved?.status === 'error' && !saved.isRead) || hasUnreadAnswers
        ? { status: 'error' }
        : pillar && areaAnswers.isReady && !isWaiting
          ? { status: 'ready', pillar }
          : { status: 'loading' }

  // An active quit plan (quit-plan 4): the phase from the quit date and today's check-in day. Without the plan provider
  // (tests of other areas) the check-in's quit date stands in, as a smoker's plan.
  const quitPlanState = useOptionalQuitPlan()
  const quitProduct = quitPlanState?.row ? quitProductFor(quitPlanState.row) : null
  const activeQuitDate = quitPlanState ? quitPlanState.activeQuitDate : checkIn.quitDate
  const quitPlan: AreaQuitPlan | null =
    pillarId === 'smokeFree' && activeQuitDate
      ? { phase: quitPhaseFor(activeQuitDate, today), product: quitProduct ?? 'smoke', dateLabel: quitDateLabel(activeQuitDate, locale) }
      : null
  const showWho5 = who5Enabled[language as keyof typeof who5Enabled] ?? false
  const parts = pillar ? shownParts(pillar, showWho5) : []
  const state: AreaState = areaStateFor(source, parts)
  // What counts with the score off: no result, so the parts come from the config (4.2).
  const whatCountsParts = pillar ? parts : state === 'scoreOff' ? configParts(pillarId, showWho5) : []

  const focusRows = weekly?.status === 'ready' ? runningFocusRows(weekly.data, today) : []
  const { wheelchair } = answers.profile
  const { history: reviewDays } = useReviewDays()
  const currentRow = currentFocusFor(focusRows, today, reviewDays)
  const focusRow = currentRow && isFocusShown(currentRow, wheelchair) ? currentRow : null
  const focusIdea = focusRow ? focusIdeaById(focusRow.action) : undefined
  const focus: CurrentFocus | null = focusRow
    ? {
        pillar: focusRow.pillar as PillarId,
        action: focusRow.action,
        actionKey: focusIdea?.labelKey ?? null,
        // The same counted days as Home and focus detail (focus_days, architecture 5.3.6).
        daysDone: focusDays?.view?.done ?? 0,
        target: focusIdea?.targetDays ?? focusTargetDays,
      }
    : null
  const focusToday = weekly?.status === 'ready' ? focusTodayFor(weekly.data, today, wheelchair, reviewDays) : null
  const nextPillar = focusToday?.kind === 'startsTomorrow' ? focusToday.row.pillar : undefined
  const nextFocus: NextFocus | null = focusToday?.kind === 'startsTomorrow' && isPillarId(nextPillar) ? { pillar: nextPillar, actionKey: focusToday.idea.labelKey } : null
  // Where "Make it my focus" saves, and the focus it replaces. A hidden one is replaced without asking.
  const isForNextWeek = weekly?.status === 'ready' && isPickForNextWeek(weekly.data, today)
  const slot = focusSlotFor(focusRows, today, reviewDays, isForNextWeek)
  const replacedRow = slot.current && isFocusShown(slot.current, wheelchair) ? slot.current : null
  // An idea this app version doesn't know is named by its area.
  const replacedAreaKey = replacedRow && isPillarId(replacedRow.pillar) ? pillarLabelKeys[replacedRow.pillar] : null
  const replacedLabelKey = replacedRow ? (focusIdeaById(replacedRow.action)?.labelKey ?? replacedAreaKey) : null

  const isSaved = pillar ? isSavedNotMeasured(pillar, areaAnswers) : false
  const savedLineKey = pillar ? savedLineFor(pillar, areaAnswers) : null
  const gapContext = {
    card: areaCardFor(pillarId, checkIn.planNow(), checkIn.answersFor),
    answers: areaAnswers,
    isWeekAnswered: areaAnswers.isWeekAnswered(pillarId),
    savedLineKey,
    isAreaBuilding: state === 'building',
    isUnread: areaAnswers.isUnread(pillarId),
  }

  const unanswered = unansweredReadingOf(savedReadings)
  const step = pillar
    ? nextStepFor({
        pillar,
        state,
        shown: parts,
        input,
        ...gapContext,
        hasUnansweredReading: unanswered !== null && isReadingCurrent(unanswered.measuredOn, today),
        hasHealthSleep: (checkIn.health?.nights ?? []).some((night) => night.sessionCount > 0),
        smokeAtHome: answers.tobacco.smokeAtHome,
        lowBmi: offer.lowBmi,
        wheelchair,
        typicalDay: weekly?.status === 'ready' ? weekly.data.typicalDay : null,
        hasRecentSteps: offer.hasRecentSteps,
        drinksAlcohol: offer.drinksAlcohol,
        canOfferAlcoholFreeDay: offer.canOfferAlcoholFreeDay,
        heldBackIdeas: offer.heldBackIdeas,
        focus,
        nextFocus,
        quitPlan,
      })
    : state === 'scoreOff'
      ? ({ kind: score.status === 'noConsent' && score.isPaused ? 'scorePaused' : 'scoreOff' } as const)
      : null

  useTitleFocusAfterAnswer(state === 'notMeasured' && wheelchair === null, wheelchair !== null, titleRef)
  const openFromWheelchairCard = useTitleFocusWithoutStep(wheelchair === true, titleRef, onOpen)
  const openFromStep = useTitleFocusWithoutStep(step !== null, titleRef, onOpen)
  // Scoring spec 5: in a break Food keeps its last value until this day.
  const carriedDaysLeft = pillarId === 'food' && pillar?.measured ? input?.food?.carriedDaysLeft : undefined
  const canCheckInFood = carriedDaysLeft !== undefined && gapContext.card === 'open'
  const openFromFoodLine = useTitleFocusWithoutStep(canCheckInFood, titleRef, onOpen)
  // The link goes with the last reading.
  const openReadings = useTitleFocusWithoutStep(hasSavedReadings(savedReadings), titleRef, onOpen)

  // Another phone's sync can rule "An alcohol-free day" out while it is on the screen (RF-267).
  const isFreeDayShown = step?.kind === 'idea' && step.idea.id === alcoholCaution.freeDayIdeaId
  const isMeantForOldIdea = useIdeaGone({
    isShown: isFreeDayShown,
    isOffered: offer.canOfferAlcoholFreeDay,
    canGo: offer.ideaCanGo,
    onGone: () => {
      actionError.clear()
      // The card changes in place and focus stays, so the new step is read (Halimat).
      if (step?.kind === 'idea') AccessibilityInfo.announceForAccessibility(t('pillar.detail.makeFocusA11y', { action: t(step.idea.labelKey) }))
      else if (step?.kind === 'nothing') AccessibilityInfo.announceForAccessibility(t('pillar.detail.nothingToChange'))
    },
  })

  // The same rule for saving the idea as for showing it (Dr. Fatima). Always read: another phone can be found a moment
  // before this page hears it. Another phone's review can move the focus to next week meanwhile: then this tap is dropped. Also
  // when the page was closed, as it no longer hears of that.
  const latestSlot = useRef<typeof slot | null>(slot)
  useLayoutEffect(() => {
    latestSlot.current = slot
  })
  useLayoutEffect(
    () => () => {
      latestSlot.current = null
    },
    [],
  )
  const mayStillSave = async (idea: FocusIdea): Promise<boolean> => {
    isChecking.current = true
    actionError.tryAgain()
    const check = await offer.checkIdea(idea.id).finally(() => {
      isChecking.current = false
    })
    if (check === 'notYet') actionError.show()
    else actionError.clear()
    return check === 'yes' && latestSlot.current !== null && isSameFocusSlot(slot, latestSlot.current)
  }

  // A second quick tap would save it again.
  const isSavingFocus = useRef(false)
  const saveFocus = async (idea: FocusIdea) => {
    setPendingIdea(null)
    if (isSavingFocus.current) return
    isSavingFocus.current = true
    await checkAndSaveFocus(idea).finally(() => {
      isSavingFocus.current = false
    })
  }
  const checkAndSaveFocus = async (idea: FocusIdea) => {
    // The offer can change while the sheet is open (RF-146).
    if (!weekly || !isOfferedIdea(idea, offer) || !(await mayStillSave(idea))) return
    try {
      // A focus already running this week is replaced and counts from today (architecture 5.3.6, area detail K2).
      await weekly.saveFocus({ weekStart: slot.weekStart, pillar: idea.pillar, action: idea.id, progressDays: 0, dismissedPillars: [], countsFrom: slot.countsFrom })
      setToast(t(isForNextWeek ? 'focusDetail.nextSavedToast' : 'pillar.detail.focusSavedToast', { action: t(idea.labelKey) }))
    } catch (error) {
      // The card goes when the score is off, so the reason is a toast. For any other failure weekly.saveError owns the message.
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs) notSavedToast.show(refusedAs)
    }
  }

  const makeFocus = async (idea: FocusIdea) => {
    if (isMeantForOldIdea() || isChecking.current || isSavingFocus.current) return
    if (!replacedRow) await saveFocus(idea)
    else if (await mayStillSave(idea)) setPendingIdea(idea)
  }

  const tryAgain = () => {
    if (checkIn.status === 'error') checkIn.retry()
    if (weekly?.status === 'error') weekly.retry()
    saved?.retry()
  }

  const sourceName = (id: SourceId) =>
    id === 'health' ? t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect') : t(sourceKeys[id])

  const sources = sourcesFor(pillarId, areaAnswers)

  const levelLine = (() => {
    if (!pillar || state === 'scoreOff') return null
    if (isSaved) return t('pillar.detail.savedNotMeasured')
    if (state === 'notMeasured') return t('pillar.detail.notMeasured')
    if (state === 'notAdded') return t('pillar.detail.notAddedYet')
    if (state === 'building' && pillar.progress) return t('pillar.detail.levelBuilding', { progress: t('pillar.detail.progress', { ...pillar.progress }) })
    // The same pill as Home in every phase (quit-plan 4.1): "Quit plan" ahead, "Quit plan · day {day}" from day 1.
    if (quitPlan) return quitPlan.phase.kind === 'ahead' ? t('home.areas.quitPlan') : t('home.areas.quitPlanDay', { day: quitPlan.phase.day })
    if (state === 'quitPlan') return t('home.areas.quitPlan')
    const key = levelKeyFor(pillar)
    return key ? t(key) : null
  })()

  // Partial, Full and Quit plan show the Home level pill (sections 3 and 4.2); Not added and Building stay plain text.
  const showPill = pillar !== null && levelLine !== null && (state === 'partial' || state === 'full' || state === 'quitPlan')

  const dataList =
    pillar && (state === 'partial' || state === 'full' || state === 'building')
      ? dataListFor(pillarId, { today, answersFor: checkIn.answersFor, health: checkIn.health, nonDrinker: input?.alcohol?.nonDrinker ?? false }, t, format)
      : null

  const whatCounts: WhatCountsSectionProps = {
    pillar: pillarId,
    state,
    parts: whatCountsParts,
    input,
    format,
    smokeAtHome: answers.tobacco.smokeAtHome,
    measuredDate: (daysAgo) => mediumDate(addDays(today, -daysAgo), locale),
    gapContext,
    savedReadings,
    today,
    expiredLine: (day) => t('pillar.detail.gapExpired', { monthYear: monthYear(day, locale) }),
    readingDate: (day) => mediumDate(day, locale),
    onOpen,
    onOpenReadings: openReadings,
    onOpenHealth: openHealth,
    onLeaveOutSugar: leaveOutBloodSugar,
    onTryAgain: tryAgain,
    measureLines,
  }

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="area.detail" contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section * 3 }]}>
        <TopBar onBack={onBack} testID="area.back" markerTestID={`area.detail.pillar.${pillarId}`}>
          <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={levelLine ? t('pillar.detail.headerA11y', { area, level: levelLine }) : area} style={[styles.header, isLarge && styles.headerLarge]} testID="area.detail.header">
            <AreaPicture pillar={pillarId} />
            {/* The pill is at the right edge. When it doesn't fit beside the name it goes under it, at the left. */}
            <View testID="area.detail.header.text" style={isLarge ? styles.headerTextLarge : styles.headerText}>
              <View style={styles.name}>
                <AppText variant="title" maxScale={pillarId === 'healthNumbers' ? longTitleMaxFontSizeMultiplier : undefined} testID="area.detail.title">
                  {area}
                </AppText>
              </View>
              {showPill && pillar ? (
                <View testID="area.detail.level">
                  <LevelPill level={pillar.level} quitPhase={quitPlan?.phase ?? null} showChevron={false} isLarge testID="area.detail.levelPill" />
                </View>
              ) : levelLine ? (
                <View style={styles.levelLine}>
                  <AppText variant="secondary" testID="area.detail.level">
                    {levelLine}
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>
        </TopBar>
        {carriedDaysLeft !== undefined && state !== 'loading' && state !== 'error' ? (
          <FoodCarriedLine lastDay={dayAndMonth(addDays(scoreDay, carriedDaysLeft), locale)} onStartCheckIn={canCheckInFood ? () => openFromFoodLine({ to: 'checkIn' }) : null} />
        ) : null}
        {pillarId === 'mood' ? <SecondaryButton label={t('help.link')} onPress={() => onOpen({ to: 'needHelp' })} testID="area.detail.needHelp" /> : null}

        {state === 'loading' ? (
          <View testID="area.detail.state.loading" accessible accessibilityLabel={t('pillar.detail.loadingA11y', { area })} style={styles.centered}>
            <ActivityIndicator color={themeColors.accent} />
          </View>
        ) : null}

        {state === 'error' ? <AreaLoadError onTryAgain={tryAgain} testID="area.detail.state.error" /> : null}

        {state === 'notMeasured' ? (
          <View testID="area.detail.state.notMeasured" style={styles.section}>
            <WheelchairCard wheelchair={wheelchair} onOpen={openFromWheelchairCard} />
            <View style={styles.besideCard}>
              <AreaLinks pillar={pillarId} onOpen={onOpen} />
            </View>
          </View>
        ) : null}

        {state !== 'loading' && state !== 'error' && state !== 'notMeasured' ? (
          <View testID={`area.detail.state.${state}`} style={styles.section}>
            {step ? <NextStepCard step={step} pillar={pillarId} area={area} locale={locale} onOpen={openFromStep} onOpenHealth={openHealth} onMakeFocus={(idea) => void makeFocus(idea)} makeFocusRef={makeFocusRef} errorMessage={isFreeDayShown ? actionError.message : null} /> : null}
            {/* Dr. Fatima 5.4: the safety note for people who drink on 6 or 7 days of 7. Plain text, never an alert. */}
            {pillarId === 'alcohol' && offer.alcoholCaution ? (
              <View style={styles.besideCard}>
                <AppText variant="secondary" testID="area.detail.alcoholCaution">
                  {t('focusDetail.alcoholCaution')}
                </AppText>
              </View>
            ) : null}
            {whatCountsParts.length === 0 ? null : pillarId === 'healthNumbers' && openReadingsStore ? (
              <ReadingsWhatCounts {...whatCounts} openReadingsStore={openReadingsStore} />
            ) : (
              <WhatCountsSection {...whatCounts} />
            )}
            {dataList ? <YourDataSection list={dataList} today={today} language={language} locale={locale} /> : null}
            {pillar ? (
              <PointsSection
                pillar={pillar}
                state={state}
                isSavedNotMeasured={isSaved}
                area={area}
                parts={parts}
                sources={sources.length === 0 ? null : joinList(sources.map(sourceName), language)}
                hidePoints={pillarId === 'body' && answers.profile.hideWeight}
                quitPlan={quitPlan}
                quitProduct={pillarId === 'smokeFree' ? quitProduct : null}
                locale={locale}
                onOpen={onOpen}
              />
            ) : (
              <ScoreOffPoints area={area} pillar={pillarId} onOpen={onOpen} />
            )}
          </View>
        ) : null}
      </ScrollView>
      <ChangeFocusSheet
        visible={pendingIdea !== null && replacedRow !== null}
        isForNextWeek={isForNextWeek}
        currentAction={replacedLabelKey ? t(replacedLabelKey) : ''}
        onConfirm={() => {
          if (pendingIdea) void saveFocus(pendingIdea)
        }}
        onKeep={() => setPendingIdea(null)}
        returnFocusRef={makeFocusRef}
      />
      {toast ? <Toast text={toast} onHide={() => setToast(null)} testID="home.toast.focusSaved" /> : null}
    </View>
  )
}

type ScoreOffPointsProps = { area: string; pillar: PillarId; onOpen: OpenAreaLink }

// S1 (4.2): the weight line and the two links only. No result is calculated with the score off, so the weight is
// read from the scoring config.
const ScoreOffPoints = ({ area, pillar, onOpen }: ScoreOffPointsProps) => {
  const { t } = useTranslation()
  return (
    <View testID="area.detail.points" style={styles.besideCard}>
      <AppText variant="question">{t('pillar.detail.pointsTitle')}</AppText>
      <View testID="area.detail.weight">
        <AppText variant="secondary">{t('pillar.detail.weight', { area, weight: currentScoringConfig.weights[pillar] })}</AppText>
      </View>
      <AreaLinks pillar={pillar} onOpen={onOpen} />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  // From 150% the picture stands above the name, so long words keep the full width.
  headerLarge: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.item,
  },
  headerTextLarge: {
    alignItems: 'flex-start',
    gap: 4,
  },
  headerText: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // Two on a line stand at its two edges; one alone on a line stands at its start.
    justifyContent: 'space-between',
    columnGap: spacing.item,
    rowGap: 4,
  },
  name: {
    flexShrink: 1,
  },
  // Plain text under the name, on a line of its own.
  levelLine: {
    width: '100%',
  },
  besideCard: {
    marginHorizontal: 4,
    gap: spacing.item,
  },
  section: {
    gap: spacing.section,
  },
  centered: {
    paddingVertical: spacing.section,
    alignItems: 'center',
  },
})
