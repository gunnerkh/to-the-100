import type { ComponentResult, PillarId, PillarResult } from '@tothe100/core-scoring'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { dayStartTimeLabel } from '../../checkInAnswers'
import { partNameKey, partPointsFor, quitPointsLineFor, roundHalfUp, showsQuitPlanPoints, type AreaQuitPlan, type AreaState } from '../../areaDetail'
import type { QuitProduct } from '../../quitPlan'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, ProgressBar, TextLink } from '../OnboardingParts'
import type { OpenAreaLink } from './types'

export type PointsSectionProps = {
  pillar: PillarResult
  state: AreaState
  // Something is saved, but it doesn't measure the area right now (`isSavedNotMeasured`): "Not counted yet" would promise more.
  isSavedNotMeasured: boolean
  area: string
  parts: readonly ComponentResult[]
  // Null: the line is left out (`sourcesFor`).
  sources: string | null
  hidePoints: boolean
  // An active quit plan (quit-plan 4.1), and the tobacco product for a vaper with no plan.
  quitPlan?: AreaQuitPlan | null
  quitProduct?: QuitProduct | null
  // From localeFor: the day-start {time} follows the phone's region ("04:00" on a GB phone, "4:00 AM" on a US one; RF-108).
  locale: string
  onOpen: OpenAreaLink
}

const Line = ({ text, testID }: { text: string; testID?: string }) => (
  <View testID={testID}>
    <AppText variant="secondary">{text}</AppText>
  </View>
)

// The two links at the end of every area page.
export const AreaLinks = ({ pillar, onOpen }: { pillar: PillarId; onOpen: OpenAreaLink }) => {
  const { t } = useTranslation()
  return (
    <>
      <TextLink isFlush label={t('pillar.detail.whyMatters')} onPress={() => onOpen({ to: 'why', pillar })} testID="area.detail.whyMatters" />
      <TextLink isFlush label={t('scoreInfo.title')} onPress={() => onOpen({ to: 'howScoreWorks' })} testID="area.detail.howScoreWorks" />
    </>
  )
}

// Slot G (section 8): after everything else. The area's weight and the user's points inside it (K1);
// never the area's share of today's total.
export const PointsSection = ({
  pillar,
  state,
  isSavedNotMeasured,
  area,
  parts,
  sources,
  hidePoints,
  quitPlan = null,
  quitProduct = null,
  locale,
  onOpen,
}: PointsSectionProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const time = dayStartTimeLabel(locale)
  const isMeasured = state === 'partial' || state === 'full' || showsQuitPlanPoints(state, quitPlan?.product ?? quitProduct)
  const quitLineKey = quitPointsLineFor(state, quitPlan)
  const partPoints = partPointsFor(parts)
  const measuredParts = parts.filter((part) => part.earned !== null)

  const earned = roundHalfUp(pillar.earned)
  const pointLines = () => {
    if (!isMeasured) return null
    if (hidePoints) {
      return (
        <View style={styles.besideCard}>
          <Line text={t('pillar.body.pointsHidden')} testID="area.detail.pointsHidden" />
        </View>
      )
    }
    return (
      <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="area.detail.points.card">
        <AppText variant="strong">{t('pillar.detail.points', { points: earned, max: pillar.available })}</AppText>
        {/* The words above say the same: screen readers skip it. */}
        {pillar.available > 0 ? (
          <ProgressBar share={earned / pillar.available} testID="area.detail.points.bar" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        ) : null}
        {pillar.available < pillar.weight ? <Line text={t('pillar.detail.pointsCounted')} /> : null}
        {measuredParts.map((part) => (
          <Line
            key={part.id}
            testID={`area.detail.points.part.${part.id}`}
            text={t('pillar.detail.partPoints', { part: t(partNameKey(pillar.id, part.id)), points: partPoints.get(part.id) ?? 0, max: part.max })}
          />
        ))}
      </View>
    )
  }

  return (
    <View testID="area.detail.points" style={styles.section}>
      <View style={styles.besideCard}>
        <AppText variant="question">{t('pillar.detail.pointsTitle')}</AppText>
      </View>
      {pointLines()}
      <View style={styles.besideCard}>
        <Line text={t('pillar.detail.weight', { area, weight: pillar.weight })} testID="area.detail.weight" />
        {/* K5 (co-signed by Dr. Fatima): no points lines for current smokers, only when points start; vapers keep theirs
            (quit-plan 4.1). One test ID on whichever line shows, so the checks don't depend on the language (section 11). */}
        {quitLineKey ? <Line text={t(quitLineKey, { time })} testID="area.detail.pointsFromQuit" /> : null}
        {!isSavedNotMeasured && (state === 'notAdded' || state === 'building') ? <Line text={t('pillar.detail.notCounted')} /> : null}
        {isMeasured && sources !== null ? <Line text={t('pillar.detail.source', { sources })} testID="area.detail.source" /> : null}
        {/* TODO(Sulaman): "Latest data: {when}" (section 8 line 6) needs the newest input time per area. */}
        <AreaLinks pillar={pillar.id} onOpen={onOpen} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.cardGap,
  },
  besideCard: {
    marginHorizontal: 4,
    gap: spacing.item,
  },
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
})
