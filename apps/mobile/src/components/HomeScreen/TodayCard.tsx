import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { answeredCount } from '../../checkInAnswers'
import { maxFontSizeMultiplier, minTapTarget, radius, sideBySideMinWidth, spacing, todayButtonMinWidth, typography } from '../../consts'
import { useCheckIn, useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import type { SleepRow, StepsRow } from '../../homeToday'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import type { HomeLink, OpenHomeLink } from './types'

export type TodayCardProps = {
  layout: HomeLayout
  sleep: SleepRow
  steps: StepsRow
  // For the step numbers ("6,240 / 8,000"; AZ "6 240 / 8 000").
  locale: string
  onOpen: OpenHomeLink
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
}

// One Today row: tick circle · label · value, at least 48 pt tall. An empty circle means "not yet today".
// At 150% and up the value wraps under the label, indented to it.
const TodayRow = ({ label, value, tick, isLarge, onPress, accessibilityLabel, testID, stateTestID }: RowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? t('home.rowA11yLabel', { label, value })}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.tick}>
        {tick === 'none' ? null : (
          <Ionicons
            name={tick === 'filled' ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={themeColors.accent}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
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

const sleepValue = (t: ReturnType<typeof useTranslation>['t'], sleep: SleepRow): string =>
  sleep.kind === 'value'
    ? t('home.sleepValue', { hours: Math.floor(sleep.minutes / 60), minutes: sleep.minutes % 60 })
    : t('home.sleepConfirm')

const stepsValue = (t: ReturnType<typeof useTranslation>['t'], steps: StepsRow, locale: string): string => {
  if (steps.kind === 'notInYet') return t('home.stepsNotInYet')
  if (steps.kind === 'noData') return t('home.stepsNoData')
  const format = new Intl.NumberFormat(locale)
  return t('home.stepsValue', { steps: format.format(steps.steps), goal: format.format(steps.goal) })
}

const stepsTick = (steps: StepsRow): Tick => {
  if (steps.kind !== 'value') return 'none'
  return steps.reached ? 'filled' : 'empty'
}

// Home's Today card, slot D (build spec 4; daily check-in 4.2 and 5; H9, H10).
export const TodayCard = ({ layout, sleep, steps, locale, onOpen }: TodayCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const checkIn = useCheckIn()
  const [cardWidth, setCardWidth] = useState<number | null>(null)
  const [showsSnapPlaceholder, setShowsSnapPlaceholder] = useState(false)
  const isLarge = layout === 'large'

  if (checkIn.status === 'loading') {
    return (
      <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.today.state.loading">
        <AppText>{t('common.loading')}</AppText>
      </View>
    )
  }
  if (checkIn.status === 'error') {
    return (
      <View style={[styles.card, { borderColor: themeColors.border }]}>
        <StatusMessage text={t('checkIn.loadError')} testID="home.today.state.error" />
        <TextLink label={t('common.tryAgain')} onPress={checkIn.retry} testID="home.today.tryAgain" />
      </View>
    )
  }

  const open = (link: HomeLink) => () => onOpen(link)
  const plan = checkIn.planNow()
  const answered = answeredCount(plan, checkIn.answersFor)
  const checkInValue = checkIn.isDone
    ? t('home.checkInDone')
    : answered === 0
      ? t('home.questions', { count: plan.cards.length })
      : t('home.questionsLeft', { count: plan.cards.length - answered })

  // Side by side at default text, unless the card is narrower than 288 pt; stacked at 150% and up.
  const isSideBySide = !isLarge && (cardWidth === null || cardWidth >= sideBySideMinWidth)
  const onButtonAreaLayout = (event: LayoutChangeEvent) => setCardWidth(event.nativeEvent.layout.width)

  const primary = checkIn.isDone ? (
    <AppText testID="home.today.doneMessage">{t('home.doneMessage')}</AppText>
  ) : (
    <PrimaryButton
      label={t(answered === 0 ? 'home.startCheckIn' : 'home.finishCheckIn')}
      onPress={open({ to: 'checkIn' })}
      testID={answered === 0 ? 'home.today.startCheckIn' : 'home.today.finishCheckIn'}
    />
  )

  const buttons = (
    <View onLayout={onButtonAreaLayout} style={styles.buttonArea}>
      <View style={isSideBySide ? styles.buttonRow : styles.buttonStack}>
        <View style={[isSideBySide && styles.half, styles.doneSlot]}>{primary}</View>
        <View style={isSideBySide && styles.half}>
          {/* Always secondary and never hidden, offline included (build spec 4.2). Snap or say is not built yet. */}
          <SecondaryButton label={t('home.snapOrSay')} onPress={() => setShowsSnapPlaceholder(true)} testID="home.today.snapOrSay" />
        </View>
      </View>
      {showsSnapPlaceholder ? <StatusMessage text={t('home.snapComingSoon')} testID="home.today.snapPlaceholder" /> : null}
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
      <TodayRow
        label={t('home.sleepLabel')}
        value={sleepValue(t, sleep)}
        tick={sleep.kind === 'value' ? 'filled' : 'empty'}
        isLarge={isLarge}
        // TODO(Sulaman): open the check-in at the Sleep card once the sheet can start at a card.
        onPress={open(sleep.kind === 'value' ? { to: 'area', pillar: 'sleep' } : { to: 'checkIn' })}
        testID="home.today.sleepRow"
      />
      <TodayRow
        label={t('home.stepsLabel')}
        value={stepsValue(t, steps, locale)}
        tick={stepsTick(steps)}
        isLarge={isLarge}
        onPress={open({ to: 'area', pillar: 'activity' })}
        testID="home.today.stepsRow"
      />
      {steps.kind === 'noData' ? (
        <View style={styles.indented}>
          <TextLink role="link" label={t('home.checkSettings')} onPress={open({ to: 'connectedData' })} testID="home.today.checkSettings" />
        </View>
      ) : null}
    </View>
  )

  return (
    <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.today">
      <AppText variant="question">{t('home.todayTitle')}</AppText>
      {/* Large text: the buttons sit directly under the title, the rows follow (large-text layout 3). */}
      {isLarge ? buttons : rows}
      {isLarge ? rows : buttons}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingVertical: 4,
  },
  tick: {
    width: 24,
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
    lineHeight: typography.body * 1.3,
  },
  rowValue: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.3,
  },
  indented: {
    paddingStart: 24 + spacing.item,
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
  doneSlot: {
    justifyContent: 'center',
  },
})
