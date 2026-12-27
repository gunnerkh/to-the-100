import { isBuilding, type PillarId } from '@tothe100/core-scoring'
import { useEffect, useRef, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { savedLineFor } from '../../areasToAdd'
import { noConnectStepReturn, type ConnectStepReturn } from '../../connectStepReturn'
import { minTapTarget, pillarLabelKeys, radius, spacing } from '../../consts'
import { useAreaItemTexts, useAreasToAdd, useCheckIn, useLeaveInFront, useSavedReadings, useThemeColors, useWeeklyReview } from '../../hooks'
import { keepAreasToAddWhole } from '../../japaneseBreaks'
import type { OpenAreaLink } from '../AreaDetailScreen'
import { measuredAreasText } from '../HomeScreen'
import { AppText, DividedCard, PrimaryButton, TextLink } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { TopBar } from '../TopBar'

export type AreasToAddScreenProps = {
  onOpen: OpenAreaLink
  onBack: () => void
  // The score is off: nothing is added for it.
  onHome: () => void
  // Back from the Connect step: the row that opened it may be gone, so focus goes to the title.
  connectStepReturn?: ConnectStepReturn
}

type RowProps = { area: string; line: string; onPress: () => void; testID: string }

// The whole row is the button.
const Row = ({ area, line, onPress, testID }: RowProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${area}. ${line}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.rowText}>
        <AppText variant="strong">{area}</AppText>
        <AppText variant="secondary">{keepAreasToAddWhole(line)}</AppText>
      </View>
      <SmallIcon name="chevron-forward" size={18} color={themeColors.secondaryText} />
    </Pressable>
  )
}

// Everything that can be added now, and what fills in by itself (home-and-pillars A3).
export const AreasToAddScreen = ({ onOpen, onBack, onHome, connectStepReturn = noConnectStepReturn }: AreasToAddScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const checkIn = useCheckIn()
  const weekly = useWeeklyReview()
  const savedReadings = useSavedReadings()
  const { score } = checkIn
  const isScoreOff = score.status === 'noConsent'
  const { leave } = useLeaveInFront()
  const title = useRef<ComponentRef<typeof Text> | null>(null)

  useEffect(() => {
    if (!isScoreOff) return undefined
    const frame = requestAnimationFrame(() => leave(onHome))
    return () => cancelAnimationFrame(frame)
  }, [isScoreOff, leave, onHome])

  useEffect(() => {
    if (connectStepReturn.count === 0) return undefined
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [connectStepReturn])

  if (isScoreOff) return <View style={[styles.screen, { backgroundColor: themeColors.background }]} />

  const hasFailed = checkIn.status === 'error' || weekly.status === 'error' || (savedReadings?.status === 'error' && !savedReadings.isRead)
  const tryAgain = () => {
    if (checkIn.status === 'error') checkIn.retry()
    if (weekly.status === 'error') weekly.retry()
    savedReadings?.retry()
  }

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="area.add" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={onBack} testID="area.add.back">
          <AppText ref={title} variant="title">
            {t('areasToAdd.title')}
          </AppText>
        </TopBar>
        {hasFailed ? (
          <View testID="area.add.error" style={[styles.card, { backgroundColor: themeColors.card }]}>
            <AppText>{t('checkIn.loadError')}</AppText>
            <TextLink isFlush label={t('common.tryAgain')} onPress={tryAgain} testID="area.add.tryAgain" />
          </View>
        ) : (
          <Lists onOpen={onOpen} />
        )}
      </ScrollView>
    </View>
  )
}

const Lists = ({ onOpen }: { onOpen: OpenAreaLink }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { score } = useCheckIn()
  const { groups, areaAnswers } = useAreasToAdd()
  const textsFor = useAreaItemTexts()

  if (!groups || score.status !== 'ready') {
    return (
      <View testID="area.add.list.loading" accessible accessibilityLabel={t('pillar.detail.loadingA11y', { area: t('areasToAdd.title') })} style={styles.loading}>
        <ActivityIndicator color={themeColors.accent} />
      </View>
    )
  }

  const { result } = score
  const { items, fillingIn } = groups
  // One clear next step. An item that can't lead is a plain row, also when it is the only one.
  const lead = items[0]?.canLead ? items[0] : null
  const leadTexts = lead ? textsFor(lead) : null
  const others = items.filter((item) => item !== lead)

  const fillingLineFor = (id: PillarId): string => {
    const pillar = result.pillars.find((entry) => entry.id === id)
    const savedKey = pillar ? savedLineFor(pillar, areaAnswers) : null
    if (savedKey) return t(savedKey)
    if (pillar?.progress && isBuilding(pillar)) {
      const { need, unit } = pillar.progress
      return t('pillar.detail.buildingLine', { progress: t('pillar.detail.progress', { ...pillar.progress }), area: t(pillarLabelKeys[id]), need, unit })
    }
    return id === 'food' || id === 'sleep' || id === 'mood' || id === 'alcohol' ? t(`pillar.${id}.add`) : t('pillar.detail.buildingWeekly')
  }

  return (
    <>
      <View style={styles.lines}>
        <AppText testID="area.add.measured">{measuredAreasText(t, result)}</AppText>
        <AppText variant="secondary" accessibilityLabel={t('pillar.detail.addHelper')}>
          {keepAreasToAddWhole(t('pillar.detail.addHelper'))}
        </AppText>
      </View>
      {items.length === 0 && fillingIn.length === 0 ? <AppText testID="area.add.empty">{t('areasToAdd.empty')}</AppText> : null}
      {lead && leadTexts ? (
        <View testID={`area.add.row.${lead.id}`} style={[styles.card, { backgroundColor: themeColors.card }]}>
          <View accessible accessibilityLabel={`${leadTexts.area}. ${leadTexts.line}`}>
            <AppText variant="strong">{leadTexts.area}</AppText>
            <AppText>{keepAreasToAddWhole(leadTexts.line)}</AppText>
          </View>
          <View style={styles.button}>
            <PrimaryButton
              label={keepAreasToAddWhole(leadTexts.buttonLabel)}
              accessibilityLabel={leadTexts.buttonLabel}
              onPress={() => onOpen(leadTexts.link ?? { to: 'area', pillar: lead.pillar })}
              testID={`area.add.row.${lead.id}.button`}
            />
          </View>
        </View>
      ) : null}
      {others.length > 0 ? (
        <DividedCard>
          {others.map((item) => {
            const { area, line, link } = textsFor(item)
            return (
              <View key={item.id} testID={`area.add.row.${item.id}`}>
                <Row area={area} line={line} onPress={() => onOpen(link ?? { to: 'area', pillar: item.pillar })} testID={`area.add.row.${item.id}.button`} />
              </View>
            )
          })}
        </DividedCard>
      ) : null}
      {fillingIn.length > 0 ? (
        <View testID="area.add.fillingIn" style={styles.section}>
          <AppText variant="question">{t('areasToAdd.fillingIn')}</AppText>
          <DividedCard>
            {fillingIn.map((id) => (
              <Row key={id} area={t(pillarLabelKeys[id])} line={fillingLineFor(id)} onPress={() => onOpen({ to: 'area', pillar: id })} testID={`area.add.fillingIn.${id}`} />
            ))}
          </DividedCard>
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.cardGap,
  },
  lines: {
    gap: 4,
  },
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  button: {
    marginTop: 14 - spacing.item,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingVertical: spacing.item,
  },
  rowText: {
    flex: 1,
  },
  section: {
    gap: spacing.cardGap,
    marginTop: spacing.item,
  },
  loading: {
    paddingVertical: spacing.section,
    alignItems: 'center',
  },
})
