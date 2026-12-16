import type { ComponentResult, PillarResult } from '@tothe100/core-scoring'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { dayStartTimeLabel } from '../../checkInAnswers'
import { partNameKey, partPointsFor, quitPointsLineFor, roundHalfUp, showsQuitPlanPoints, type AreaQuitPlan, type AreaState } from '../../areaDetail'
import type { QuitProduct } from '../../quitPlan'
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

// Slot G (section 8): small text after everything else. The area's weight and the user's points inside it (K1);
// never the area's share of today's total.
export const PointsSection = ({
  pillar,
  state,
  area,
  parts,
  sources,
  hidePoints,
  wheelchair,
  quitPlan = null,
  quitProduct = null,
  locale,
  onOpen,
}: PointsSectionProps) => {
  const { t } = useTranslation()
  const time = dayStartTimeLabel(locale)
  const isMeasured = state === 'partial' || state === 'full' || showsQuitPlanPoints(state, quitPlan?.product ?? quitProduct)
  const quitLineKey = quitPointsLineFor(state, quitPlan)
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
      {/* K5 (co-signed by Dr. Fatima): no points lines for current smokers, only when points start; vapers keep theirs
          (quit-plan 4.1). One test ID on whichever line shows, so the checks don't depend on the language (section 11). */}
      {quitLineKey ? <Line text={t(quitLineKey, { time })} testID="area.detail.pointsFromQuit" /> : null}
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
