import type { ComponentResult, PillarResult } from '@tothe100/core-scoring'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { dayStartTimeLabel } from '../../checkInAnswers'
import { partNameKey, partPointsFor, roundHalfUp, type AreaState } from '../../areaDetail'
import { spacing } from '../../consts'
import { AppText, TextLink } from '../OnboardingParts'
import type { OpenAreaLink } from './types'

export type PointsSectionProps = {
  pillar: PillarResult
  state: AreaState
  area: string
  parts: readonly ComponentResult[]
  sources: string
  hidePoints: boolean
  wheelchair: boolean
  // Quit plan day 1 (section 11, decision 54): "Points start tomorrow…" in place of "Points start from your quit date…".
  isQuitDayOne?: boolean
  onOpen: OpenAreaLink
}

const Line = ({ text, testID }: { text: string; testID?: string }) => (
  <View testID={testID}>
    <AppText variant="secondary">{text}</AppText>
  </View>
)

// Slot G (section 8): small text after everything else. The area's weight and the user's points inside it (K1);
// never the area's share of today's total.
export const PointsSection = ({ pillar, state, area, parts, sources, hidePoints, wheelchair, isQuitDayOne = false, onOpen }: PointsSectionProps) => {
  const { t, i18n } = useTranslation()
  const time = dayStartTimeLabel(i18n.language)
  const isMeasured = state === 'partial' || state === 'full'
  const partPoints = partPointsFor(parts)
  const measuredParts = parts.filter((part) => part.earned !== null)

  const pointLines = () => {
    if (!isMeasured) return null
    if (hidePoints) return <Line text={t('pillar.body.pointsHidden')} testID="area.detail.pointsHidden" />
    return (
      <>
        <Line text={t('pillar.detail.points', { points: roundHalfUp(pillar.earned), max: pillar.available })} />
        {pillar.available < pillar.weight ? <Line text={t('pillar.detail.pointsCounted')} /> : null}
        {measuredParts.map((part) => (
          <Line
            key={part.id}
            testID={`area.detail.points.part.${part.id}`}
            text={t('pillar.detail.partPoints', { part: t(partNameKey(pillar.id, part.id, wheelchair)), points: partPoints.get(part.id) ?? 0, max: part.max })}
          />
        ))}
      </>
    )
  }

  return (
    <View testID="area.detail.points" style={styles.section}>
      <AppText variant="secondary" accessibilityRole="header">
        {t('pillar.detail.pointsTitle')}
      </AppText>
      {pointLines()}
      <Line text={t('pillar.detail.weight', { area, weight: pillar.weight })} testID="area.detail.weight" />
      {/* K5 (co-signed by Dr. Fatima): no points lines for current smokers, only when points start. One test ID on
          whichever line shows, so the K5 checks don't depend on the language (section 11). */}
      {state === 'quitPlan' ? (
        <Line text={t(isQuitDayOne ? 'pillar.smokeFree.pointsStartTomorrow' : 'pillar.smokeFree.pointsFromQuit', { time })} testID="area.detail.pointsFromQuit" />
      ) : null}
      {state === 'notAdded' || state === 'building' ? <Line text={t('pillar.detail.notCounted')} /> : null}
      {isMeasured ? <Line text={t('pillar.detail.source', { sources })} testID="area.detail.source" /> : null}
      {/* TODO(Sulaman): "Latest data: {when}" (section 8 line 6) needs the newest input time per area. */}
      <TextLink label={t('pillar.detail.whyMatters')} onPress={() => onOpen({ to: 'why', pillar: pillar.id })} testID="area.detail.whyMatters" />
      <TextLink label={t('scoreInfo.title')} onPress={() => onOpen({ to: 'howScoreWorks' })} testID="area.detail.howScoreWorks" />
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.item,
  },
})
