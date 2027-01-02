import { pastLevelFor, type PastLevel, type PillarId } from '@tothe100/core-scoring'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { areaGroups, levelLabelKeys, minTapTarget, pillarLabelKeys, radius, spacing } from '../../consts'
import { useOnboarding, useThemeColors } from '../../hooks'
import type { PastWeek } from '../../pastWeeks'
import { LevelPill } from '../HomeScreen'
import { AppText } from '../OnboardingParts'

// Home's groups, then Health numbers in a card of its own, as on Home.
const groups = [...areaGroups, { id: 'healthNumbers', titleKey: null, pillars: ['healthNumbers'] as readonly PillarId[] }]

const a11yFor = (t: TFunction, area: string, level: PastLevel): string => {
  switch (level) {
    case 'noWord':
      return area
    case 'notMeasured':
      return t('home.areas.notMeasuredNowA11yLabel', { area })
    case 'quitPlan':
      return t('home.areas.quitPlanA11yLabel', { area })
    default:
      return t('home.areas.levelA11yLabel', { area, level: t(levelLabelKeys[level]) })
  }
}

// Not a button: what the area page shows is today's.
const AreaRow = ({ id, level }: { id: PillarId; level: PastLevel }) => {
  const { t } = useTranslation()
  const area = t(pillarLabelKeys[id])
  return (
    <View accessible accessibilityLabel={a11yFor(t, area, level)} style={styles.row} testID={`progress.week.area.${id}`}>
      <AppText>{area}</AppText>
      {level === 'noWord' ? null : (
        <View style={styles.level}>
          <LevelPill level={level} quitPhase={null} showChevron={false} />
        </View>
      )}
    </View>
  )
}

export type WeekAreasProps = { week: PastWeek }

// "Your areas" from the stored row, without points. Without a score there is no row; with scoring rules this app doesn't
// know there are no levels to show: then the whole part is left out.
export const WeekAreas = ({ week: { score, configVersion, pillarFractions } }: WeekAreasProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { services } = useOnboarding()
  if (score === null || configVersion === null) return null

  const levels = new Map<PillarId, PastLevel>()
  for (const id of groups.flatMap(({ pillars }) => pillars)) {
    const level = pastLevelFor(id, pillarFractions[id], configVersion, services.scoringConfigHistory)
    if (level === null) return null
    levels.set(id, level)
  }
  return (
    <>
      <View style={styles.heading}>
        <AppText variant="question">{t('home.areas.title')}</AppText>
      </View>
      {groups.map(({ id: group, titleKey, pillars }) => (
        <View key={group} style={[styles.card, { backgroundColor: themeColors.card }]}>
          {titleKey === null ? null : (
            <AppText variant="secondary" accessibilityRole="header">
              {t(titleKey)}
            </AppText>
          )}
          {pillars.map((id) => (
            <AreaRow key={id} id={id} level={levels.get(id) ?? 'notMeasured'} />
          ))}
        </View>
      ))}
      {[...levels.values()].includes('notMeasured') ? (
        <View style={styles.besideCard}>
          <AppText variant="secondary" accessibilityLabel={t('progress.week.notMeasuredA11y')} testID="progress.week.notMeasured">
            {t('progress.week.notMeasured')}
          </AppText>
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  heading: {
    marginTop: spacing.item,
    marginHorizontal: 4,
  },
  besideCard: {
    marginHorizontal: 4,
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
  },
  // A level that doesn't fit beside the name goes to its own line, end-aligned, as on Home.
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // A line that leaves room in the minimum height stands in its middle.
    alignContent: 'center',
    columnGap: spacing.item,
    rowGap: 4,
    paddingVertical: 4,
  },
  level: {
    marginStart: 'auto',
  },
})
