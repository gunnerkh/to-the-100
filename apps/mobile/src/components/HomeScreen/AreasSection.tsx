import Ionicons from '@expo/vector-icons/Ionicons'
import { isBuilding, type PillarId, type PillarResult, type ScoreResult } from '@tothe100/core-scoring'
import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { isActivityWithoutSteps, isSavedNotMeasured } from '../../areasToAdd'
import { areaGroups, levelLabelKeys, lineHeights, maxFontSizeMultiplier, minTapTarget, pillarLabelKeys, radius, spacing, typography } from '../../consts'
import { useAreaAnswers, useThemeColors } from '../../hooks'
import type { QuitPhase } from '../../quitPlan'
import { AppText } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { isShownLevel, LevelPill } from './LevelPill'
import type { OpenHomeLink } from './types'

type IconName = ComponentProps<typeof Ionicons>['name']

// Decorative only, hidden from screen readers. TODO(Halimat): the area icons from the design board.
export const areaIcons: Record<PillarId, IconName> = {
  activity: 'walk-outline',
  fitness: 'barbell-outline',
  sleep: 'moon-outline',
  body: 'body-outline',
  food: 'restaurant-outline',
  smokeFree: 'leaf-outline',
  alcohol: 'wine-outline',
  mood: 'happy-outline',
  familyFriends: 'people-outline',
  purpose: 'compass-outline',
  healthNumbers: 'pulse-outline',
}

// `isUnread`: what is saved for the area isn't known, so the row never says "not added".
type AreaRowProps = { pillar: PillarResult; isSaved: boolean; isUnread: boolean; quitPhase?: QuitPhase | null; onOpen: OpenHomeLink }

const AreaRow = ({ pillar, isSaved, isUnread, quitPhase = null, onOpen }: AreaRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const area = t(pillarLabelKeys[pillar.id])
  const accessibilityLabel =
    quitPhase && quitPhase.kind !== 'ahead'
      ? t('home.areas.quitPlanDayA11yLabel', { area, day: quitPhase.day })
      : pillar.level === 'quitPlan' || quitPhase
        ? t('home.areas.quitPlanA11yLabel', { area })
      : isShownLevel(pillar.level)
        ? t('home.areas.levelA11yLabel', { area, level: t(levelLabelKeys[pillar.level]) })
        : t(isActivityWithoutSteps(pillar) ? 'home.areas.notMeasuredNowA11yLabel' : isSaved ? 'home.areas.savedA11yLabel' : isUnread || isBuilding(pillar) ? 'home.areas.notMeasuredA11yLabel' : 'home.areas.notAddedA11yLabel', { area })

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => onOpen({ to: 'area', pillar: pillar.id })}
      testID={`home.area.${pillar.id}`}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={areaIcons[pillar.id]} size={24} color={themeColors.secondaryText} accessibilityElementsHidden importantForAccessibility="no" />
      {/* When the name and the label don't fit on one line, the label moves to its own line, end-aligned. */}
      <View style={styles.rowText}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.areaName, { color: themeColors.text }]}>
          {area}
        </Text>
        <View style={styles.label}>
          <LevelPill level={pillar.level} quitPhase={quitPhase} />
        </View>
      </View>
      <SmallIcon name="chevron-forward" size={18} color={themeColors.secondaryText} />
    </Pressable>
  )
}

export type AreasSectionProps = {
  result: ScoreResult
  // The active quit plan's phase, for the Smoke-free row only.
  quitPhase?: QuitPhase | null
  onOpen: OpenHomeLink
}

// Your areas, slot F (build spec 6). Fixed order, never re-sorted by level; no points, no trend arrows, no red.
export const AreasSection = ({ result, quitPhase = null, onOpen }: AreasSectionProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const pillarById = (id: PillarId) => result.pillars.find((pillar) => pillar.id === id)
  const areaAnswers = useAreaAnswers()
  const isSaved = (pillar: PillarResult) => isSavedNotMeasured(pillar, areaAnswers)
  const healthNumbers = pillarById('healthNumbers')

  return (
    <View style={styles.section} testID="home.areas">
      <AppText variant="question">{t('home.areas.title')}</AppText>
      {areaGroups.map((group) => (
        <View key={group.id} style={[styles.card, { backgroundColor: themeColors.card }]} testID={`home.areas.${group.id}`}>
          <AppText variant="secondary" accessibilityRole="header">
            {t(group.titleKey)}
          </AppText>
          {group.pillars.map((id) => {
            const pillar = pillarById(id)
            return pillar ? <AreaRow key={id} pillar={pillar} isSaved={isSaved(pillar)} isUnread={areaAnswers.isUnread(id)} quitPhase={id === 'smokeFree' ? quitPhase : null} onOpen={onOpen} /> : null
          })}
        </View>
      ))}
      {/* TODO(Sulaman): the Health numbers row card lists blood pressure, sugar and cholesterol once readings are stored. */}
      {healthNumbers ? (
        <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="home.areas.healthNumbers">
          <AreaRow pillar={healthNumbers} isSaved={isSaved(healthNumbers)} isUnread={areaAnswers.isUnread('healthNumbers')} onOpen={onOpen} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.item,
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingVertical: 4,
  },
  rowText: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.item,
    rowGap: 4,
  },
  areaName: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  label: {
    marginStart: 'auto',
  },
})
