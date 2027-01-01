import type { PillarId, ScoreMove } from '@tothe100/core-scoring'
import type { TFunction } from 'i18next'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { noConnectStepReturn, type ConnectStepReturn } from '../../connectStepReturn'
import { areaGroups, lineHeights, maxFontSizeMultiplier, pillarLabelKeys, primaryButtonHeight, radius, spacing, typography } from '../../consts'
import { useCheckIn, useHomeView, useIconSize, useOnboarding, useOptionalQuitPlan, useOptionalWeeklyReview, useThemeColors } from '../../hooks'
import { joinCharacters } from '../../japaneseBreaks'
import { dateFormat, localeFor } from '../../locale'
import { monthYear } from '../../monthYear'
import { quitDateLabel } from '../../quitPlan'
import { isPausedForQuestion, pausedAreaKey } from '../../scoreTrend'
import { expiredBetween, type ExpiredAnswers } from '../../setupAnswers'
import { skippedPillarsFor, whyViewFor, type WhyChanges, type WhyTrend, type WhyView } from '../../whyScoreMoved'
import { buildingA11y, buildingText, ScoreStatusLine, trendIconFor, useStatusLineHeight } from '../HomeScreen'
import { AppText, DividedCard, TextLink } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { TopBar } from '../TopBar'

export type WhyScoreMovedLink = { to: 'area'; pillar: PillarId } | { to: 'scoreConsent' } | { to: 'howScoreWorks' }

export type WhyScoreMovedScreenProps = {
  onOpen: (link: WhyScoreMovedLink) => void
  onBack: () => void
  // Goes up each time the screen comes back into view (the route's focus effect): screen-reader focus returns to the
  // area line that was opened (section 6).
  returnFocusKey?: number
  // The screen comes back into view after the Connect step: the link that led there is usually gone, so focus goes to the
  // title (permissions 7.1 part 8).
  connectStepReturn?: ConnectStepReturn
}

// Home order (14.3), Health numbers last: the order of part 3's items.
const homeOrder: readonly PillarId[] = [...areaGroups.flatMap((group) => group.pillars), 'healthNumbers']

const trendLine = (t: TFunction, trend: WhyTrend): string => {
  if (trend.kind === 'updated') return t('home.score.updated')
  if (trend.change > 0) return t('home.score.trendUp', { count: trend.change })
  if (trend.change < 0) return t('home.score.trendDown', { count: -trend.change })
  return t('home.score.trendSame')
}

const trendA11y = (t: TFunction, trend: WhyTrend): string => {
  if (trend.kind === 'updated') return t('home.score.a11y.updated')
  if (trend.change > 0) return t('home.score.a11y.trendUp', { count: trend.change })
  if (trend.change < 0) return t('home.score.a11y.trendDown', { count: -trend.change })
  return t('home.score.a11y.trendSame')
}

// "Sunday 13 December"; JA 「12月13日（日）」 (section 2).
const reviewDayLabel = (day: string, language: string, locale: string): string => {
  if (language !== 'ja') return quitDateLabel(day, locale)
  const [, month, date] = day.split('-').map(Number)
  const weekday = dateFormat('ja', { weekday: 'short' }).format(new Date(`${day}T12:00:00`))
  return `${month}月${date}日（${weekday}）`
}

// Section 7: no-break spaces inside the date, so "December 14: 93" wraps as one piece. The space after a comma stays a
// plain space: an all-no-break "Monday, December 14: 93" is wider than a line at 200%, and iOS then breaks it by force,
// on the simulator just before the score. JA has no spaces: word joiners between the date's characters keep it whole
// (Halimat, #434). Split and join rather than a lookbehind regex.
// A date with no comma (en-GB "Monday 14 December") keeps a plain space after the weekday instead, or the whole date
// is one piece wider than a line at 200% and iOS leaves the score alone on the next line (simulator, 20 Dec).
const noBreak = (text: string): string => text.replace(/ /g, '\u00A0')

const unbreakableDate = (date: string, language: string): string => {
  if (language === 'ja') return joinCharacters(date)
  if (date.includes(', ')) return date.split(', ').map(noBreak).join(', ')
  const weekdayEnd = date.indexOf(' ')
  if (weekdayEnd < 0) return date
  return `${date.slice(0, weekdayEnd)} ${noBreak(date.slice(weekdayEnd + 1))}`
}

type LineButtonProps = {
  label: string
  // Part 4: the area name the label starts with (`{area}` comes first in EN, AZ and JA), so the change can move to
  // line 2 as one piece (section 7). Part 3 sentences wrap freely.
  area?: string
  a11yLabel?: string
  // The reason below the line, read with it.
  detail?: string
  // What the line leads to, when that isn't plain from its words. Read with it too.
  action?: string
  onPress: () => void
  testID: string
  lineRef?: (node: ComponentRef<typeof Pressable> | null) => void
}

// "Activity · 2 higher" as ["Activity · ", "2 higher"]: the name with its separator, then the change. A label that
// doesn't start with the name stays whole.
export const splitAreaLine = (label: string, area: string): readonly string[] => {
  if (!label.startsWith(area)) return [label]
  const rest = label.slice(area.length)
  const separator = /^\s*[·・]\s*/.exec(rest)?.[0] ?? ''
  const change = rest.slice(separator.length)
  return change ? [area + separator, change] : [label]
}

// An area line (parts 3 and 4): full width, 56 pt or taller, the chevron at the end, beside the first line, decorative.
const LineButton = ({ label, area, a11yLabel, detail, action, onPress, testID, lineRef }: LineButtonProps) => {
  const themeColors = useThemeColors()
  const parts = area ? splitAreaLine(label, area) : [label]
  const { lineHeight } = useStatusLineHeight()
  const shownChevronSize = useIconSize(chevronSize)
  return (
    <Pressable
      ref={lineRef}
      accessibilityRole="button"
      accessibilityLabel={[a11yLabel ?? label, detail, action].filter((text) => text !== undefined).join(' ')}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.lineTexts}>
        <View style={styles.lineParts}>
          {parts.map((part, index) => (
            <Text key={index} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.lineText, { color: themeColors.text }]}>
              {part}
            </Text>
          ))}
        </View>
        {detail === undefined ? null : (
          <AppText variant="secondary" testID={`${testID}.lastAdded`}>
            {detail}
          </AppText>
        )}
        {action === undefined ? null : (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.lineText, styles.lineAction, { color: themeColors.accent }]}>
            {action}
          </Text>
        )}
      </View>
      <SmallIcon name="chevron-forward" size={chevronSize} color={themeColors.accent} style={{ marginTop: (lineHeight - shownChevronSize) / 2 }} />
    </Pressable>
  )
}

// Why your score moved (docs/design/why-score-moved.md): which areas moved the score since the review day, as changes
// only, in words and small whole numbers. No primary button, no colour, no signs. Reads Home's score card and the
// check-in's `lastWeeklyScore`, never the weekly row itself.
export const WhyScoreMovedScreen = ({ onOpen, onBack, returnFocusKey = 0, connectStepReturn }: WhyScoreMovedScreenProps) => {
  const { i18n } = useTranslation()
  const { answers, services } = useOnboarding()
  const checkIn = useCheckIn()
  const { scoreCard } = useHomeView()
  const quitPlan = useOptionalQuitPlan()
  const weekly = useOptionalWeeklyReview()

  const result = checkIn.score.status === 'ready' ? checkIn.score.result : null
  const smokeFree = result?.pillars.find((pillar) => pillar.id === 'smokeFree')
  const input = checkIn.score.status === 'ready' ? checkIn.score.input : undefined
  const skipped = skippedPillarsFor({
    tobaccoStatus: input?.tobacco?.status ?? null,
    inQuitPlan: Boolean(quitPlan ? quitPlan.activeQuitDate : checkIn.quitDate) || smokeFree?.level === 'quitPlan' || input?.tobacco?.inQuitPlan === true,
    hideWeight: answers.profile.hideWeight,
  })
  const { checkInDay, setupDay } = checkIn
  // No reason unless the weekly answers were read: a newer answer could be among them.
  const saved = weekly?.status === 'ready' ? weekly.data : null
  const expiredSince = (from: string) => (saved === null ? {} : expiredBetween(answers, { periodic: saved.periodic, healthWeights: saved.healthWeights, setupDay, tobaccoRow: quitPlan?.row ?? null, from, to: checkInDay }))
  const live = whyViewFor({ card: scoreCard, weekly: checkIn.lastWeeklyScore, result, skipped, expiredSince })

  // Rule 6: worked out when the screen opens, then kept. A loading view, "score off" or "score paused" (the user may
  // turn it on and come back) gives way to a newer one. A score turned off or paused meanwhile always wins: its numbers
  // may not be shown any more (RF-156).
  const { wheelchair } = answers.profile
  const isWeekPending = checkIn.lastWeeklyScore.status === 'pending'
  const [{ view: kept, wheelchair: keptWheelchair, isWeekPending: wasWeekPending }, setKept] = useState({ view: live, wheelchair, isWeekPending })
  const isScoreHidden = live.kind === 'scoreOff' || live.kind === 'scorePaused'
  // A new answer to the wheelchair question, which a line here leads to: the old line would still ask for it.
  const hasNewAnswer = keptWheelchair !== wheelchair
  // Shown before the weekly score is read, which can fail: what changed comes when it is.
  const isWithoutWeek = kept.kind === 'building' && wasWeekPending
  const isPassing = isScoreHidden || hasNewAnswer || isWithoutWeek || kept.kind === 'loading' || kept.kind === 'scoreOff' || kept.kind === 'scorePaused'
  const view = isPassing ? live : kept
  useEffect(() => {
    if (isPassing && (live.kind !== kept.kind || hasNewAnswer || wasWeekPending !== isWeekPending)) setKept({ view: live, wheelchair, isWeekPending })
  }, [isPassing, live, kept, hasNewAnswer, wheelchair, wasWeekPending, isWeekPending])

  return <WhyScoreMovedView view={view} wheelchair={wheelchair} locale={localeFor(i18n.language, services.region)} onOpen={onOpen} onBack={onBack} returnFocusKey={returnFocusKey} connectStepReturn={connectStepReturn} />
}

export type WhyScoreMovedViewProps = WhyScoreMovedScreenProps & { view: WhyView; wheelchair: boolean | null; locale: string }

// What the screen shows for a worked-out view (exported for the tests).
export const WhyScoreMovedView = ({ view, wheelchair, locale, onOpen, onBack, returnFocusKey = 0, connectStepReturn = noConnectStepReturn }: WhyScoreMovedViewProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  // Skeleton lines are as tall as the status line, at the same capped text scale.
  const { lineHeight } = useStatusLineHeight()
  const title = useRef<ComponentRef<typeof Text> | null>(null)
  const lineNodes = useRef(new Map<string, ComponentRef<typeof Pressable>>())
  const opened = useRef<string | null>(null)

  // Focus starts on the title (section 6).
  useEffect(() => {
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Back from an area detail: focus returns to the line that was opened, or to the title when a new wheelchair answer took it away.
  useEffect(() => {
    if (returnFocusKey === 0 || opened.current === null) return
    const node = lineNodes.current.get(opened.current) ?? null
    const frame = focusOn({ current: node }, title)
    return () => cancelAnimationFrame(frame)
  }, [returnFocusKey])

  // After the effect above, so the title wins.
  useEffect(() => {
    if (connectStepReturn.count === 0) return undefined
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [connectStepReturn])

  const openArea = (pillar: PillarId, testID: string) => {
    opened.current = testID
    onOpen({ to: 'area', pillar })
  }
  const keepLine = (testID: string) => (node: ComponentRef<typeof Pressable> | null) => {
    if (node) lineNodes.current.set(testID, node)
    else lineNodes.current.delete(testID)
  }
  const area = (id: PillarId) => t(pillarLabelKeys[id])
  // "Last added September 2026. You can add a new one.": the answer behind this area became too old since the review day.
  const lastAdded = (expired: ExpiredAnswers, id: PillarId) => {
    const day = expired[id]
    return day === undefined ? undefined : t('pillar.detail.gapExpired', { monthYear: monthYear(day, locale) })
  }
  const cardStyle = [styles.card, { backgroundColor: themeColors.card }]

  // Part 3 (pillar-detail 14.4 items, same keys and order). The scoring-update item waits for its strings, as on How your
  // score works; the row 6 check itself is `useCheckIn`'s `scoringUpdated`.
  const whatChanged = (changes: WhyChanges, expired: ExpiredAnswers) => {
    const items = [
      ...homeOrder.filter((id) => changes.added.includes(id)).map((id) => ({ id, testID: `progress.why.change.added.${id}`, text: t('progress.moved.newArea', { area: area(id) }), detail: undefined, action: undefined })),
      ...homeOrder.filter((id) => changes.paused.includes(id)).map((id) => ({ id, testID: `progress.why.change.paused.${id}`, text: t(pausedAreaKey(id, wheelchair), { area: area(id) }), detail: lastAdded(expired, id), action: isPausedForQuestion(id, wheelchair) ? t('scoreInfo.change.answerQuestion') : undefined })),
    ]
    if (items.length === 0) return null
    return (
      <View style={styles.section}>
        <View style={styles.besideCard}>
          <AppText variant="question" testID="progress.why.whatChanged">
            {t('scoreInfo.whatChanged')}
          </AppText>
        </View>
        <DividedCard>
          {items.map((item) => (
            <LineButton key={item.testID} label={item.text} detail={item.detail} action={item.action} onPress={() => openArea(item.id, item.testID)} testID={item.testID} lineRef={keepLine(item.testID)} />
          ))}
        </DividedCard>
      </View>
    )
  }

  // Part 4: at most two lines, biggest first. "·" is never read; no sign, no colour.
  const areaLines = (lines: readonly ScoreMove[], expired: ExpiredAnswers) => (
    <View style={styles.section}>
      <View style={styles.besideCard}>
        <AppText variant="question" testID="progress.why.moved">
          {t('progress.moved.biggestTitle')}
        </AppText>
      </View>
      <DividedCard testID="progress.why.areas">
        {lines.map((move) => {
          const testID = `progress.why.area.${move.pillarId}`
          const params = { area: area(move.pillarId), count: Math.abs(move.points) }
          return (
            <LineButton
              key={testID}
              label={move.points > 0 ? t('progress.moved.higher', params) : t('progress.moved.lower', params)}
              area={params.area}
              a11yLabel={move.points > 0 ? t('progress.moved.higherA11y', params) : t('progress.moved.lowerA11y', params)}
              detail={lastAdded(expired, move.pillarId)}
              onPress={() => openArea(move.pillarId, testID)}
              testID={testID}
              lineRef={keepLine(testID)}
            />
          )
        })}
      </DividedCard>
      <View style={styles.besideCard}>
        <AppText variant="secondary" testID="progress.why.pointsNote">
          {t('progress.moved.pointsNote')}
        </AppText>
      </View>
    </View>
  )

  const stateContent = () => {
    switch (view.kind) {
      case 'loading':
        return (
          <View accessible accessibilityLabel={t('home.score.loadingA11yLabel')} testID="progress.why.state.loading" style={cardStyle}>
            {[0.6, 0.8, 0.5].map((width) => (
              <View key={width} style={[styles.skeleton, { width: `${width * 100}%`, height: lineHeight, backgroundColor: themeColors.surface }]} />
            ))}
          </View>
        )
      case 'scoreOff':
        return (
          <View testID="progress.why.state.scoreOff" style={cardStyle}>
            <TextLink isFlush role="link" label={t('home.score.off')} accessibilityLabel={t('home.score.a11y.off')} onPress={() => onOpen({ to: 'scoreConsent' })} testID="progress.why.turnOn" />
          </View>
        )
      case 'scorePaused':
        return (
          <View testID="progress.why.state.scorePaused" style={cardStyle}>
            <TextLink isFlush role="link" label={t('home.score.paused')} accessibilityLabel={t('home.score.a11y.paused')} onPress={() => onOpen({ to: 'scoreConsent' })} testID="progress.why.seeWhy" />
          </View>
        )
      case 'building':
        return (
          <View testID="progress.why.state.building" style={styles.state}>
            <View style={cardStyle}>
              <View accessible accessibilityLabel={buildingA11y(t, view)} testID="progress.why.building">
                <AppText>{buildingText(t, view)}</AppText>
              </View>
              <AppText>{t('progress.moved.noNumber')}</AppText>
            </View>
            {whatChanged(view.changes, view.expired)}
          </View>
        )
      case 'baseline':
        return (
          <View testID="progress.why.state.baseline" style={cardStyle}>
            <AppText>{t('home.score.baseline', { day: view.day, total: view.total })}</AppText>
            <AppText>{t('progress.moved.notYet')}</AppText>
          </View>
        )
      case 'waiting':
        return (
          <View testID="progress.why.state.waiting" style={cardStyle}>
            <AppText>{t(`home.score.waiting.${view.reviewDay}`)}</AppText>
            <AppText>{t('progress.moved.notYet')}</AppText>
          </View>
        )
      case 'number': {
        const date = reviewDayLabel(view.then.day, i18n.language, locale)
        // The screen reader label keeps the plain date.
        const dateNoBreak = unbreakableDate(date, i18n.language)
        // The same grey arrow as Home's card; none for "Scoring updated".
        const icon = trendIconFor(view.trend)
        return (
          <View testID="progress.why.state.number" style={styles.state}>
            <View
              accessible
              accessibilityLabel={t('progress.moved.summaryA11y', { now: view.now, then: view.then.score, date, trend: trendA11y(t, view.trend) })}
              testID="progress.why.summary"
              style={cardStyle}
            >
              <AppText variant="question">{t('progress.moved.now', { score: view.now })}</AppText>
              <AppText>{t('progress.moved.then', { date: dateNoBreak, score: view.then.score })}</AppText>
              <ScoreStatusLine text={trendLine(t, view.trend)} icon={icon} testID="progress.why.trend" iconTestID="progress.why.trendIcon" />
            </View>
            {whatChanged(view.changes, view.expired)}
            {view.lines.length > 0 ? areaLines(view.lines, view.expired) : null}
            {view.small ? (
              <View style={styles.besideCard}>
                <AppText testID="progress.why.small">{t('progress.moved.small')}</AppText>
              </View>
            ) : null}
          </View>
        )
      }
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="progress.why" contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={onBack} testID="progress.why.back">
          <AppText variant="title" ref={title} testID="progress.why.title">
            {t('progress.moved.title')}
          </AppText>
        </TopBar>
        {stateContent()}
        <View style={styles.links}>
          <TextLink isFlush role="link" label={t('scoreInfo.title')} onPress={() => onOpen({ to: 'howScoreWorks' })} testID="progress.why.howScoreWorks" />
          <View testID="progress.why.footer">
            <AppText variant="secondary">{t('scoreInfo.footer')}</AppText>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

const chevronSize = 20

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.section,
  },
  state: {
    gap: spacing.section,
  },
  section: {
    gap: spacing.cardGap,
  },
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  // Headings and texts outside a card stand a little inside its edge.
  besideCard: {
    marginHorizontal: 4,
  },
  // 16 above, as drawn: less than the gap between the other parts.
  links: {
    marginHorizontal: 4,
    marginTop: spacing.card - spacing.section,
    gap: 4,
  },
  line: {
    minHeight: primaryButtonHeight,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
    paddingVertical: spacing.card,
  },
  lineTexts: {
    flex: 1,
    gap: 4,
  },
  lineParts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  lineAction: {
    fontWeight: '600',
  },
  lineText: {
    flexShrink: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  skeleton: {
    borderRadius: 4,
  },
})
