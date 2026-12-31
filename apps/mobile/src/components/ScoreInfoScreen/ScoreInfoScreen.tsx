import { currentScoringConfig, type PillarId } from '@tothe100/core-scoring'
import type { TranslationKey } from '@tothe100/core-i18n'
import { useEffect, useRef, type ComponentRef, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { noConnectStepReturn, type ConnectStepReturn } from '../../connectStepReturn'
import { areaChangesFor, isPausedForQuestion, pausedAreaKey } from '../../scoreTrend'
import {
  areaGroups,
  evidenceByPillar,
  evidenceMeaningKeys,
  evidenceWordKeys,
  lineHeights,
  maxFontSizeMultiplier,
  minTapTarget,
  pillarLabelKeys,
  spacing,
  typography,
} from '../../consts'
import { useCheckIn, useOnboarding, useThemeColors } from '../../hooks'
import type { OpenAreaLink } from '../AreaDetailScreen'
import { measuredAreasText } from '../HomeScreen'
import { AppText, TextLink } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { TopBar } from '../TopBar'

export type ScoreInfoScreenProps = {
  onOpen: OpenAreaLink
  onBack: () => void
  // "See what changed" (Home, weekly review) opens the screen scrolled to What changed this week (14.4). When that
  // section isn't shown, the screen opens at the top.
  section?: 'whatChanged'
  // The screen comes back into view after the Connect step: the link that led there is usually gone, so focus goes to the
  // title (permissions 7.1 part 8).
  connectStepReturn?: ConnectStepReturn
}

type Group = { id: string; testID: string; titleKey: TranslationKey; pillars: readonly PillarId[] }

// Home order (14.3), Health numbers as its own group.
const groups: readonly Group[] = [
  ...areaGroups.map((group) => ({ id: group.id, testID: `scoreInfo.group.${group.id}`, titleKey: group.titleKey, pillars: group.pillars })),
  { id: 'healthNumbers', testID: 'scoreInfo.group.healthNumbers', titleKey: 'term.pillar.healthNumbers', pillars: ['healthNumbers'] },
]

const weights = currentScoringConfig.weights

const homeOrder: readonly PillarId[] = groups.flatMap((group) => group.pillars)

type SectionProps = {
  testID: string
  title: string
  children: ReactNode
  onLayout?: (y: number) => void
  headingRef?: Ref<ComponentRef<typeof Text>>
}

const Section = ({ testID, title, children, onLayout, headingRef }: SectionProps) => (
  <View testID={testID} style={styles.section} onLayout={onLayout ? (event) => onLayout(event.nativeEvent.layout.y) : undefined}>
    <AppText variant="question" ref={headingRef}>
      {title}
    </AppText>
    {children}
  </View>
)

// How your score works (pillar-detail 14): the method, the same for everyone. No primary button, nothing behind a
// tap, no user levels or points. The public method link is hidden in v1 (K4).
export const ScoreInfoScreen = ({ onOpen, onBack, section, connectStepReturn = noConnectStepReturn }: ScoreInfoScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { score, lastWeeklyScore } = useCheckIn()
  const { wheelchair } = useOnboarding().answers.profile
  const scrollView = useRef<ScrollViewInstance | null>(null)
  const scrolledToSection = useRef(false)
  const userScrolled = useRef(false)
  const whatChangedHeading = useRef<ComponentRef<typeof Text> | null>(null)
  const title = useRef<ComponentRef<typeof Text> | null>(null)
  useEffect(() => {
    if (connectStepReturn.count === 0) return undefined
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [connectStepReturn])

  // What changed this week (14.4): today's areas against the last weekly score (the review day's row, as Home's trend
  // reads it). Hidden with score consent off (14.5) and when nothing changed. Added areas first, then areas no longer
  // counted, each in Home order.
  const changes = score.status === 'ready' ? areaChangesFor(lastWeeklyScore, score.result) : { added: [], paused: [] }
  const changeLines = [
    ...homeOrder
      .filter((id) => changes.added.includes(id))
      .map((id) => ({ testID: `scoreInfo.screen.change.added.${id}`, text: t('progress.moved.newArea', { area: t(pillarLabelKeys[id]) }), hasQuestion: false })),
    ...homeOrder
      .filter((id) => changes.paused.includes(id))
      .map((id) => ({ testID: `scoreInfo.screen.change.paused.${id}`, text: t(pausedAreaKey(id, wheelchair), { area: t(pillarLabelKeys[id]) }), hasQuestion: isPausedForQuestion(id, wheelchair) })),
  ]

  // "See what changed": scroll to the section and move screen-reader focus to its heading, when the section is shown.
  // No animation on this screen (16.3), so the jump is instant. Once only: a later layout change doesn't move the user,
  // and neither does a section that appears after the user has started scrolling (Halimat, #424).
  const scrollToWhatChanged = (y: number) => {
    if (section !== 'whatChanged' || scrolledToSection.current) return
    scrolledToSection.current = true
    if (userScrolled.current) return
    scrollView.current?.scrollTo({ y, animated: false })
    // One frame later, after the scroll, so the screen reader doesn't drop it (Android and iOS, accessibilityFocus.ts).
    focusOn(whatChangedHeading)
  }

  const measuredLine = (() => {
    if (score.status === 'noConsent') {
      if (score.isPaused) {
        return (
          <TextLink role="link" label={t('home.score.paused')} accessibilityLabel={t('home.score.a11y.paused')} onPress={() => onOpen({ to: 'scoreConsent' })} testID="scoreInfo.seeWhy" />
        )
      }
      return <TextLink role="link" label={t('home.score.off')} accessibilityLabel={t('home.score.a11y.off')} onPress={() => onOpen({ to: 'scoreConsent' })} testID="scoreInfo.turnOn" />
    }
    if (score.status !== 'ready') return null
    return <AppText>{measuredAreasText(t, score.result)}</AppText>
  })()

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView
        ref={scrollView}
        onScrollBeginDrag={() => {
          userScrolled.current = true
        }}
        testID="scoreInfo.screen"
        contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section }]}
      >
        <TopBar onBack={onBack} testID="scoreInfo.back">
          <AppText ref={title} variant="title" testID="scoreInfo.screen.title">
            {t('scoreInfo.title')}
          </AppText>
        </TopBar>
        <View testID="scoreInfo.screen.measured">{measuredLine}</View>

        <Section testID="scoreInfo.section.whatItIs" title={t('scoreInfo.whatItIsTitle')}>
          <AppText>{t('scoreInfo.intro')}</AppText>
        </Section>
        <Section testID="scoreInfo.section.whatItIsnt" title={t('scoreInfo.whatItIsntTitle')}>
          <AppText>{t('scoreInfo.whatItIsnt')}</AppText>
        </Section>

        <Section testID="scoreInfo.section.addsUp" title={t('scoreInfo.addsUpTitle')}>
          <AppText>{t('scoreInfo.addsUpLine')}</AppText>
          {groups.map((group) => (
            <View key={group.id} testID={group.testID} style={styles.group}>
              <AppText variant="secondary" accessibilityRole="header">
                {t('scoreInfo.groupPoints', { group: t(group.titleKey), points: group.pillars.reduce((sum, id) => sum + weights[id], 0) })}
              </AppText>
              {group.pillars.map((id) => {
                const area = t(pillarLabelKeys[id])
                const lines = [
                  t('scoreInfo.areaRow', { weight: weights[id], level: t(evidenceWordKeys[evidenceByPillar[id]]) }),
                  id === 'activity' ? t('pillar.activity.wheelchair.notMeasured') : null,
                  id === 'fitness' ? t('scoreInfo.fitnessComingSoon') : null,
                  id === 'smokeFree' ? t('scoreInfo.smokeFreeQuit') : null,
                ].filter((line): line is string => line !== null)
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={[
                      t('scoreInfo.areaRowA11y', { area, weight: weights[id], level: t(evidenceWordKeys[evidenceByPillar[id]]) }),
                      ...lines.slice(1),
                    ].join(' ')}
                    onPress={() => onOpen({ to: 'area', pillar: id })}
                    testID={`scoreInfo.area.${id}`}
                    style={({ pressed }) => [styles.areaRow, { borderColor: themeColors.divider, opacity: pressed ? 0.7 : 1 }]}
                  >
                    <View style={styles.areaText}>
                      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.areaName, { color: themeColors.text }]}>
                        {area}
                      </Text>
                      {lines.map((line) => (
                        <AppText key={line} variant="secondary">
                          {line}
                        </AppText>
                      ))}
                    </View>
                    <SmallIcon name="chevron-forward" size={18} color={themeColors.secondaryText} />
                  </Pressable>
                )
              })}
            </View>
          ))}
        </Section>

        <View testID="scoreInfo.section.extras">
          <AppText>{t('scoreInfo.extras')}</AppText>
        </View>

        <Section testID="scoreInfo.section.missing" title={t('scoreInfo.missingTitle')}>
          <AppText>{`${t('scoreInfo.measured')} ${t('scoreInfo.minimum')}`}</AppText>
        </Section>

        <Section testID="scoreInfo.section.levels" title={t('scoreInfo.levelsTitle')}>
          <AppText>{t('scoreInfo.levelsLine')}</AppText>
          <AppText>{t('scoreInfo.level.gettingStarted')}</AppText>
          <AppText>{t('scoreInfo.level.good')}</AppText>
          <AppText>{t('scoreInfo.level.great')}</AppText>
          <AppText>{t('scoreInfo.level.notAdded')}</AppText>
        </Section>

        <Section testID="scoreInfo.section.evidence" title={t('scoreInfo.evidenceTitle')}>
          <AppText>{t('scoreInfo.evidenceIntro')}</AppText>
          {(['strong', 'moderate', 'early'] as const).map((level) => (
            <View key={level} accessible style={styles.evidence}>
              <AppText>{t('scoreInfo.evidence.label', { level: t(evidenceWordKeys[level]) })}</AppText>
              <AppText variant="secondary">{t(evidenceMeaningKeys[level])}</AppText>
            </View>
          ))}
        </Section>

        <Section testID="scoreInfo.section.updates" title={t('scoreInfo.updatesTitle')}>
          <AppText>{t('scoreInfo.updates')}</AppText>
        </Section>
        {/* The scoring-update item (14.4 row 1) waits for its strings (`scoreInfo.change.updated`, `scoreChanges.<version>`), written with the first config after v1; the row 6 check is `useCheckIn`'s `scoringUpdated`. */}
        {changeLines.length > 0 ? (
          <Section testID="scoreInfo.section.whatChanged" title={t('scoreInfo.whatChanged')} onLayout={scrollToWhatChanged} headingRef={whatChangedHeading}>
            {changeLines.map((line) => (
              <View key={line.testID}>
                <AppText testID={line.testID}>{line.text}</AppText>
                {line.hasQuestion ? <TextLink isFlush role="link" label={t('scoreInfo.change.answerQuestion')} onPress={() => onOpen({ to: 'area', pillar: 'activity' })} testID="scoreInfo.screen.change.answerQuestion" /> : null}
              </View>
            ))}
          </Section>
        ) : null}

        <View testID="scoreInfo.screen.version">
          <AppText variant="secondary">{t('scoreInfo.version', { version: currentScoringConfig.version })}</AppText>
        </View>
        <View testID="scoreInfo.screen.footer">
          <AppText variant="secondary">{t('scoreInfo.footer')}</AppText>
        </View>
      </ScrollView>
    </View>
  )
}

// Exported for Why this matters, which shows the same research line.
export const useEvidenceLine = () => {
  const { t } = useTranslation()
  return (id: PillarId) => ({
    label: t('scoreInfo.evidence.label', { level: t(evidenceWordKeys[evidenceByPillar[id]]) }),
    meaning: t(evidenceMeaningKeys[evidenceByPillar[id]]),
  })
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.section,
  },
  section: {
    gap: spacing.item,
  },
  group: {
    gap: spacing.item,
  },
  areaRow: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingVertical: spacing.item,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  areaText: {
    flex: 1,
    gap: 2,
  },
  areaName: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  evidence: {
    gap: 2,
  },
})
