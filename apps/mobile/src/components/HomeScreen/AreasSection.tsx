import Ionicons from '@expo/vector-icons/Ionicons'
import type { Level, PillarId, PillarResult, ScoreResult } from '@tothe100/core-scoring'
import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { areaGroups, levelLabelKeys, maxFontSizeMultiplier, minTapTarget, pillarLabelKeys, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { QuitPhase } from '../../quitPlan'
import { AppText } from '../OnboardingParts'
import type { OpenHomeLink } from './types'

type IconName = ComponentProps<typeof Ionicons>['name']

// Decorative only, hidden from screen readers. TODO(Halimat): the area icons from the design board.
const areaIcons: Record<PillarId, IconName> = {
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

type ShownLevel = keyof typeof levelLabelKeys

const isShownLevel = (level: Level): level is ShownLevel => level in levelLabelKeys

type LevelPillProps = { level: Level; quitPhase: QuitPhase | null }

// The level word in a tinted pill (G24-G26): neutral, blue, green with a tick. The word is always there,
// so the colour never carries the meaning alone. "—" for an area with no data, never 0. With an active quit plan the
// pill follows the plan, never the points: "Quit plan ›" ahead, "Quit plan · day {day} ›" from day 1 (quit-plan 4).
const LevelPill = ({ level, quitPhase }: LevelPillProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  if (level === 'quitPlan' || quitPhase) {
    const label = quitPhase && quitPhase.kind !== 'ahead' ? t('home.areas.quitPlanDay', { day: quitPhase.day }) : t('home.areas.quitPlan')
    return (
      <View style={[styles.pill, styles.outlinePill, { borderColor: themeColors.accent }]}>
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillText, { color: themeColors.accent }]}>
          {`${label} ›`}
        </Text>
      </View>
    )
  }
  if (!isShownLevel(level)) {
    return (
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillText, { color: themeColors.secondaryText }]}>
        —
      </Text>
    )
  }
  const background = { gettingStarted: themeColors.levelNeutral, good: themeColors.levelGood, great: themeColors.levelGreat }[level]
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      {level === 'great' ? <Ionicons name="checkmark" size={16} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" /> : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.pillText, { color: themeColors.text }]}>
        {t(levelLabelKeys[level])}
      </Text>
    </View>
  )
}

type AreaRowProps = { pillar: PillarResult; quitPhase?: QuitPhase | null; onOpen: OpenHomeLink }

const AreaRow = ({ pillar, quitPhase = null, onOpen }: AreaRowProps) => {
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
        : t('home.areas.notAddedA11yLabel', { area })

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
      <Ionicons name="chevron-forward" size={18} color={themeColors.secondaryText} accessibilityElementsHidden importantForAccessibility="no" />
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
  const healthNumbers = pillarById('healthNumbers')

  return (
    <View style={styles.section} testID="home.areas">
      <AppText variant="question">{t('home.areas.title')}</AppText>
      {areaGroups.map((group) => (
        <View key={group.id} style={[styles.card, { borderColor: themeColors.border }]} testID={`home.areas.${group.id}`}>
          <AppText variant="secondary" accessibilityRole="header">
            {t(group.titleKey)}
          </AppText>
          {group.pillars.map((id) => {
            const pillar = pillarById(id)
            return pillar ? <AreaRow key={id} pillar={pillar} quitPhase={id === 'smokeFree' ? quitPhase : null} onOpen={onOpen} /> : null
          })}
        </View>
      ))}
      {/* TODO(Sulaman): the Health numbers row card lists blood pressure, sugar and cholesterol once readings are stored. */}
      {healthNumbers ? (
        <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.areas.healthNumbers">
          <AreaRow pillar={healthNumbers} onOpen={onOpen} />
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
    borderWidth: 1,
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
    lineHeight: typography.body * 1.3,
  },
  label: {
    marginStart: 'auto',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.button,
    paddingHorizontal: spacing.item,
    paddingVertical: 2,
  },
  outlinePill: {
    borderWidth: 1,
  },
  pillText: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
})
