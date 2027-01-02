import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { deletingLineDelayMs, largeTextFontScale, maxFontSizeMultiplier, pillarLabelKeys, radius, spacing } from '../../consts'
import { useDelayedFlag, useLeaveInFront, useThemeColors, type PastWeeksState } from '../../hooks'
import { weekDatesLabel, type PastWeek } from '../../pastWeeks'
import { AppText, LoadingLine, StatusMessage, TextLink } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'

const asSentence = (text: string): string => (/[.。]$/.test(text) ? text : `${text}.`)

type RowNode = ComponentRef<typeof Pressable>
type WeekRowProps = { week: PastWeek; locale: string; isFirst: boolean; rowRef?: RefObject<RowNode | null>; onOpen: () => void }

// Opens the week, also one without a score.
const WeekRow = ({ week, locale, isFirst, rowRef, onOpen }: WeekRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const area = week.pillar ? t(pillarLabelKeys[week.pillar]) : null
  const label = [
    weekDatesLabel(week, locale, 'long'),
    week.score === null ? t('progress.past.noScore') : t('home.score.a11y.number', { score: week.score }),
    ...(area ? [area] : []),
  ]
  const score =
    week.score === null ? (
      <AppText variant="secondary">—</AppText>
    ) : (
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.score, { color: themeColors.text }]}>
        {week.score}
      </Text>
    )
  return (
    <Pressable
      ref={rowRef}
      accessibilityRole="button"
      accessibilityLabel={label.map(asSentence).join(' ')}
      onPress={onOpen}
      testID={`progress.past.week.${week.lastDay}`}
      style={({ pressed }) => [styles.row, !isFirst && { borderTopWidth: 1, borderColor: themeColors.divider }, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.rowText} testID={`progress.past.rowText.${week.lastDay}`}>
        <AppText variant="strong">{weekDatesLabel(week, locale)}</AppText>
        {area ? <AppText variant="secondary">{area}</AppText> : null}
        {/* Beside a large score and the arrow, "Dözümlülük" would break inside the word on a narrow phone. */}
        {isLarge ? score : null}
      </View>
      {isLarge ? null : score}
      <SmallIcon name="chevron-forward" size={20} color={themeColors.accent} />
    </Pressable>
  )
}

export type PastWeeksSectionProps = { state: PastWeeksState; locale: string; onRetry: () => void; onOpenWeek: (reviewDay: string) => void; returnKey?: number }

// Past weeks (notes.md 1 and 2), newest first. A failed read never looks like weeks without a score.
export const PastWeeksSection = ({ state, locale, onRetry, onOpenWeek, returnKey }: PastWeeksSectionProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { isInFront } = useLeaveInFront()
  // The week that was opened last, and the row it has now: the list can load again meanwhile, with new rows.
  const [openedDay, setOpenedDay] = useState<string | null>(null)
  const openedRow = useRef<RowNode | null>(null)
  const title = useRef<ComponentRef<typeof Text> | null>(null)
  const leftWith = useRef<{ returnKey: number | undefined } | null>(null)

  // Back from a week: screen-reader focus returns to its row, or to the heading when the week is no longer listed.
  // `returnKey` goes up each time the tab comes into view. While the list loads, the focus waits for it.
  useEffect(() => {
    if (!leftWith.current || leftWith.current.returnKey === returnKey || state.status === 'loading' || !isInFront()) return undefined
    leftWith.current = null
    if (state.status !== 'ready') return undefined
    const frame = focusOn(openedRow, title)
    return () => cancelAnimationFrame(frame)
  }, [returnKey, state.status, isInFront])

  const isSlow = useDelayedFlag(state.status === 'loading', deletingLineDelayMs)

  const openWeek = (reviewDay: string) => {
    leftWith.current = { returnKey }
    setOpenedDay(reviewDay)
    onOpenWeek(reviewDay)
  }

  if (state.status === 'hidden' || (state.status === 'loading' && !isSlow) || (state.status === 'ready' && state.weeks.length === 0)) return null
  return (
    <View style={styles.section} testID="progress.past">
      <View style={styles.heading}>
        <AppText variant="question" ref={title} testID="progress.past.title">
          {t('progress.past.title')}
        </AppText>
      </View>
      {state.status === 'loading' ? <LoadingLine testID="progress.past.loading" /> : null}
      {state.status === 'error' ? (
        <View style={[styles.card, styles.message, { backgroundColor: themeColors.card }]}>
          <StatusMessage text={t('progress.past.loadError')} testID="progress.past.error" />
          <TextLink isFlush label={t('common.tryAgain')} onPress={onRetry} testID="progress.past.tryAgain" />
        </View>
      ) : null}
      {state.status === 'ready' ? (
        <View style={[styles.card, styles.list, { backgroundColor: themeColors.card }]}>
          {state.weeks.map((week, index) => (
            <WeekRow
              key={week.lastDay}
              week={week}
              locale={locale}
              isFirst={index === 0}
              rowRef={week.lastDay === openedDay ? openedRow : undefined}
              onOpen={() => openWeek(week.lastDay)}
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}

const rowMinHeight = 76
const scoreSize = 25

const styles = StyleSheet.create({
  section: {
    gap: spacing.cardGap,
  },
  heading: {
    marginTop: spacing.item,
    marginHorizontal: 4,
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
  },
  message: {
    paddingVertical: spacing.card,
    gap: spacing.item,
  },
  list: {
    paddingVertical: 4,
  },
  row: {
    minHeight: rowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
    paddingVertical: spacing.item,
  },
  rowText: {
    flex: 1,
  },
  score: {
    fontSize: scoreSize,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
})
