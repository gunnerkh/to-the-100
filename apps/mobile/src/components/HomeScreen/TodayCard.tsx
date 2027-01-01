import type { TFunction } from 'i18next'
import { useEffect, useRef, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { answeredCount, askedCards } from '../../checkInAnswers'
import { noConnectStepReturn, type ConnectStepReturn } from '../../connectStepReturn'
import { lineHeights, maxFontSizeMultiplier, minTapTarget, radius, sideBySideMinWidth, spacing, todayButtonMinWidth, typography } from '../../consts'
import { connectHealthLabelKeys } from '../../healthAccess'
import { useCheckIn, useIconSize, useOnboarding, useSavedReadings, useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import type { SleepRow, StepsRow } from '../../homeToday'
import { sentenceLines } from '../../sentenceLines'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import type { HomeLink, OpenHomeLink } from './types'

export type TodayCardProps = {
  layout: HomeLayout
  // Null with the health consent off (A5): the row is left out, not shown empty.
  sleep: SleepRow | null
  steps: StepsRow | null
  // The link to the health app stands under Sleep, not with Steps: that row isn't there for everyone.
  isHealthDataMissing: boolean
  // For the step numbers ("6,240 / 8,000"; AZ "6 240 / 8 000").
  locale: string
  onOpen: OpenHomeLink
  connectStepReturn?: ConnectStepReturn
  // The score card shows the same load error, and only that one is read out (RF-186).
  isErrorSilent?: boolean
}

type Tick = 'filled' | 'empty' | 'none'

type RowProps = {
  label: string
  value: string
  tick: Tick
  isLarge: boolean
  onPress: () => void
  accessibilityLabel?: string
  testID: string
  // On a plain view around the row button, so Maestro finds it on iOS too: iOS reads a labelled button as one
  // element and hides what is inside it. The view is not an accessibility element; screen readers still stop
  // once, on the button, and hear its label.
  stateTestID?: string
  ref?: Ref<ViewInstance>
}

// One Today row: tick circle · label · value, at least 48 pt tall. An empty circle means "not yet today".
// At 150% and up the value wraps under the label, indented to it.
const TodayRow = ({ label, value, tick, isLarge, onPress, accessibilityLabel, testID, stateTestID, ref }: RowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const shownTickSize = useIconSize(tickSize)
  const row = (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? t('home.rowA11yLabel', { label, value })}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.tick, { width: shownTickSize }]}>
        {tick === 'none' ? null : (
          <SmallIcon name={tick === 'filled' ? 'checkmark-circle' : 'ellipse-outline'} size={tickSize} color={themeColors.accent} />
        )}
      </View>
      <View style={[styles.rowText, isLarge && styles.rowTextLarge]}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowLabel, { color: themeColors.text }]}>
          {label}
        </Text>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowValue, { color: themeColors.secondaryText }]}>
          {value}
        </Text>
      </View>
    </Pressable>
  )
  return stateTestID ? <View testID={stateTestID}>{row}</View> : row
}

const sleepValue = (t: TFunction, sleep: SleepRow): string =>
  sleep.kind === 'value'
    ? t('home.sleepValue', { hours: Math.floor(sleep.minutes / 60), minutes: sleep.minutes % 60 })
    : t('home.sleepConfirm')

const stepsValue = (t: TFunction, steps: StepsRow, locale: string): string => {
  if (steps.kind === 'notInYet') return t('home.stepsNotInYet')
  if (steps.kind === 'noData') return t('home.stepsNoData')
  const format = new Intl.NumberFormat(locale)
  if (steps.kind === 'count') return format.format(steps.steps)
  return t('home.stepsValue', { steps: format.format(steps.steps), goal: format.format(steps.goal) })
}

const stepsTick = (steps: StepsRow): Tick => {
  if (steps.kind !== 'value') return 'none'
  return steps.reached ? 'filled' : 'empty'
}

// Home's Today card, slot D (build spec 4; daily check-in 4.2 and 5; H9, H10).
export const TodayCard = ({ layout, sleep, steps, isHealthDataMissing, locale, onOpen, connectStepReturn = noConnectStepReturn, isErrorSilent = false }: TodayCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const shownTickSize = useIconSize(tickSize)
  const checkIn = useCheckIn()
  const savedReadings = useSavedReadings()
  const tryAgain = () => {
    checkIn.retry()
    savedReadings?.retry()
  }
  const [cardWidth, setCardWidth] = useState<number | null>(null)
  const isLarge = layout === 'large'
  const { healthLink, services } = useOnboarding()
  // Where focus goes when the link is gone: the Steps row, or the Sleep row for someone without one.
  const rowRef = useRef<ViewInstance>(null)
  const connectLinkRef = useRef<ViewInstance>(null)
  useEffect(() => {
    if (connectStepReturn.count === 0) return undefined
    const frame = connectStepReturn.openedFrom === 'link' ? focusOn(connectLinkRef, rowRef) : focusOn(rowRef)
    return () => cancelAnimationFrame(frame)
  }, [connectStepReturn])

  if (checkIn.status === 'loading') {
    return (
      <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="home.today.state.loading">
        <AppText>{t('common.loading')}</AppText>
      </View>
    )
  }
  if (checkIn.status === 'error') {
    return (
      <View style={[styles.card, { backgroundColor: themeColors.card }]}>
        <StatusMessage isSilent={isErrorSilent} text={t('checkIn.loadError')} testID="home.today.state.error" />
        <TextLink label={t('common.tryAgain')} onPress={tryAgain} testID="home.today.tryAgain" />
      </View>
    )
  }

  const open = (link: HomeLink) => () => onOpen(link)
  const plan = checkIn.planNow()
  const answered = answeredCount(plan, checkIn.answersFor)
  const asked = askedCards(plan, checkIn.answersFor).length
  const checkInValue = checkIn.isDone
    ? t('home.checkInDone')
    : answered === 0
      ? t('home.questions', { count: asked })
      : t('home.questionsLeft', { count: asked - answered })

  // Side by side at default text, unless the card is narrower than 288 pt; stacked at 150% and up.
  const isSideBySide = !isLarge && (cardWidth === null || cardWidth >= sideBySideMinWidth)
  const onButtonAreaLayout = (event: LayoutChangeEvent) => setCardWidth(event.nativeEvent.layout.width)

  const startButton = (
    <PrimaryButton
      label={t(answered === 0 ? 'home.startCheckIn' : 'home.finishCheckIn')}
      onPress={open({ to: 'checkIn' })}
      testID={answered === 0 ? 'home.today.startCheckIn' : 'home.today.finishCheckIn'}
    />
  )

  // Always secondary, and shown offline too (build spec 4.2): Snap or say shows its own offline state.
  const snapButton = (
    <SecondaryButton label={t('home.snapOrSay')} onPress={open({ to: 'snapOrSay' })} testID="home.today.snapOrSay" />
  )
  const canReadMeals = services.canReadMeals ?? true

  // After Done: the message, then "Snap or say a meal", each at full width (dark-1, 6). No Snap or say in a build that
  // can't read a meal: the check-in button takes the full width.
  const buttons = checkIn.isDone ? (
    <View style={styles.doneArea}>
      <AppText testID="home.today.doneMessage">{sentenceLines(t('home.doneMessage'))}</AppText>
      {canReadMeals ? snapButton : null}
    </View>
  ) : !canReadMeals ? (
    startButton
  ) : (
    <View onLayout={onButtonAreaLayout} style={styles.buttonArea}>
      <View style={isSideBySide ? styles.buttonRow : styles.buttonStack}>
        <View style={isSideBySide && styles.half}>{startButton}</View>
        <View style={isSideBySide && styles.half}>{snapButton}</View>
      </View>
    </View>
  )

  const rows = (
    <View>
      {/* After Done the row reopens the check-in to change answers ("Done ›"). */}
      <TodayRow
        label={t('home.checkInLabel')}
        value={checkIn.isDone ? `${checkInValue} ›` : checkInValue}
        tick={checkIn.isDone ? 'filled' : 'empty'}
        isLarge={isLarge}
        onPress={open({ to: 'checkIn' })}
        accessibilityLabel={checkIn.isDone ? t('home.checkInDoneA11yLabel') : t('home.checkInRowA11yLabel', { value: checkInValue })}
        testID="home.today.checkInRow"
        stateTestID={checkIn.isDone ? 'home.today.checkInDone' : 'home.today.checkInCount'}
      />
      {sleep ? (
        <TodayRow
          ref={steps ? undefined : rowRef}
          label={t('home.sleepLabel')}
          value={sleepValue(t, sleep)}
          tick={sleep.kind === 'value' ? 'filled' : 'empty'}
          isLarge={isLarge}
          // TODO(Sulaman): open the check-in at the Sleep card once the sheet can start at a card.
          onPress={open(sleep.kind === 'value' ? { to: 'area', pillar: 'sleep' } : { to: 'checkIn' })}
          testID="home.today.sleepRow"
        />
      ) : null}
      {/* No link on a phone that can't share health data, or before the phone's status is known. */}
      {isHealthDataMissing && healthLink === 'notConnected' ? (
        <View style={{ paddingStart: shownTickSize + tickGap }}>
          <TextLink
            ref={connectLinkRef}
            isFlush
            role="link"
            label={t(connectHealthLabelKeys[services.healthAdapter.platform])}
            onPress={open({ to: 'connectHealth' })}
            testID="home.today.connectHealth"
          />
        </View>
      ) : null}
      {isHealthDataMissing && healthLink === 'connected' ? (
        <View style={{ paddingStart: shownTickSize + tickGap }}>
          <TextLink ref={connectLinkRef} isFlush role="link" label={t('home.checkSettings')} onPress={open({ to: 'connectedData' })} testID="home.today.checkSettings" />
        </View>
      ) : null}
      {steps ? (
        <TodayRow
          ref={rowRef}
          label={t('home.stepsLabel')}
          value={stepsValue(t, steps, locale)}
          tick={stepsTick(steps)}
          isLarge={isLarge}
          onPress={open({ to: 'area', pillar: 'activity' })}
          testID="home.today.stepsRow"
        />
      ) : null}
    </View>
  )

  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="home.today">
      <AppText variant="question">{t('home.todayTitle')}</AppText>
      {/* Large text: the buttons sit directly under the title, the rows follow (large-text layout 3). */}
      {isLarge ? buttons : rows}
      {isLarge ? rows : buttons}
    </View>
  )
}

// As drawn. A link under the rows starts where their labels start.
const tickSize = 26
const tickGap = 10

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tickGap,
    paddingVertical: 4,
  },
  tick: {
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.item,
  },
  rowTextLarge: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  rowLabel: {
    flexGrow: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  rowValue: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  buttonArea: {
    gap: spacing.item,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  buttonStack: {
    gap: spacing.item,
  },
  half: {
    flex: 1,
    minWidth: todayButtonMinWidth,
  },
  doneArea: {
    gap: spacing.cardGap,
    paddingTop: 4,
  },
})
