import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dayStartTimeLabel } from '../../checkInAnswers'
import { quitPlanHeroMaxFontScale, spacing } from '../../consts'
import { useOnboarding, useQuitPlan, useThemeColors, type QuitPlanStopAnswer, type QuitPlanWriteResult } from '../../hooks'
import { quitDateLabel, type QuitPhase } from '../../quitPlan'
import { TopBar } from '../AreaDetailScreen'
import { localeFor } from '../../locale'
import { AppText, SecondaryButton, TextLink } from '../OnboardingParts'
import { StopPlanSheet } from './StopPlanSheet'

export type QuitPlanScreenProps = {
  onBack: () => void
  onChangeDate: () => void
  // The plan was stopped, or it ended on its anniversary while the screen was open (no toast then): to area detail.
  onClosed: (result: QuitPlanWriteResult) => void
}

const phaseMarkers: Record<QuitPhase['kind'], string> = {
  ahead: 'quit.screen.phase.ahead',
  dayOne: 'quit.screen.phase.dayOne',
  dayN: 'quit.screen.phase.dayN',
}

// Your quit plan (quit-plan 5). No primary button in this build, no colour by phase, no counter animation, and never a
// prompt to tell, share with or invite anyone (decision 62). The phase comes from the plan, never from the points.
export const QuitPlanScreen = ({ onBack, onChangeDate, onClosed }: QuitPlanScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const quitPlan = useQuitPlan()
  const { services } = useOnboarding()
  const [freeDays, setFreeDays] = useState(0)
  const [isStopOpen, setIsStopOpen] = useState(false)
  const stopLink = useRef<ViewInstance>(null)
  const { phase, activeQuitDate, loadFreeDays } = quitPlan
  const language = i18n.language
  // RF-105, RF-108: the quit date and the day-start time follow the phone's region, as on Home and in the check-in (RF-103).
  const locale = localeFor(language, services.region)
  const product = quitPlan.product ?? 'smoke'

  useEffect(() => {
    let isActive = true
    if (phase?.kind !== 'dayN') {
      setFreeDays(0)
      return undefined
    }
    loadFreeDays().then(
      (count) => {
        if (isActive) setFreeDays(count)
      },
      // Missing is not bad (5.1 D): without the count the block stays hidden.
      () => undefined,
    )
    return () => {
      isActive = false
    }
  }, [phase, loadFreeDays])

  const stop = async (answer: QuitPlanStopAnswer) => {
    const result = await quitPlan.stop(answer)
    setIsStopOpen(false)
    if (result !== 'unchanged') onClosed(result)
  }

  const isShown = quitPlan.status === 'ready' && phase !== null && activeQuitDate !== null
  // In both returns at the same place: it must stay mounted when the plan ends under it (AppModal).
  const stopSheet = (
    <StopPlanSheet
      key="stop"
      visible={isStopOpen && isShown}
      asksQuestion={phase?.kind === 'dayN'}
      product={product}
      quitDate={activeQuitDate ? quitDateLabel(activeQuitDate, locale) : ''}
      onAnswer={stop}
      onKeep={() => setIsStopOpen(false)}
      returnFocusRef={stopLink}
    />
  )

  if (!isShown) {
    return (
      <View testID="quit.screen" style={[styles.screen, styles.centered, { backgroundColor: themeColors.background }]}>
        {quitPlan.status === 'error' ? (
          <>
            <AppText>{t('pillar.detail.error')}</AppText>
            <TextLink label={t('common.tryAgain')} onPress={quitPlan.retry} testID="quit.screen.tryAgain" />
          </>
        ) : (
          <ActivityIndicator color={themeColors.accent} />
        )}
        {stopSheet}
      </View>
    )
  }

  const date = quitDateLabel(activeQuitDate, locale)
  const time = dayStartTimeLabel(locale)
  const hero = phase.kind === 'ahead' ? t('quitPlan.startsOn', { date }) : t('quitPlan.dayHero', { day: phase.day })
  const dayBlockLabel =
    phase.kind === 'ahead' ? `${hero}.` : `${t('pillar.smokeFree.quitDay', { day: phase.day })} ${t('quitPlan.quitDateLine', { date })}.`
  const pointsLine = (() => {
    if (phase.kind === 'ahead') return t(product === 'vape' ? 'pillar.smokeFree.pointsFromQuitVape' : 'pillar.smokeFree.pointsFromQuit')
    if (phase.kind === 'dayOne') return t(product === 'vape' ? 'pillar.smokeFree.pointsUpTomorrowVape' : 'pillar.smokeFree.pointsStartTomorrow', { time })
    return null
  })()

  return (
    <View testID="quit.screen" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="quit.screen.scroll" contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section * 2 }]}>
        <TopBar onBack={onBack} testID="quit.screen.back" />
        <View testID={phaseMarkers[phase.kind]} pointerEvents="none" style={styles.marker} />
        <AppText variant="title" accessibilityRole="header">
          {t('quitPlan.title')}
        </AppText>

        {/* C: one element for the screen reader (9). */}
        <View accessible accessibilityLabel={dayBlockLabel} style={styles.block}>
          <Text testID="quit.screen.hero" maxFontSizeMultiplier={quitPlanHeroMaxFontScale} style={[styles.hero, { color: themeColors.text }]}>
            {hero}
          </Text>
          {phase.kind === 'ahead' ? null : (
            <AppText variant="secondary" testID="quit.screen.quitDate">
              {t('quitPlan.quitDateLine', { date })}
            </AppText>
          )}
        </View>

        {/* D: day 2 and on, only with 1 or more. Never slips, "of n", a streak or a percentage. */}
        {phase.kind === 'dayN' && freeDays > 0 ? (
          <View testID="quit.screen.freeDays" accessible style={styles.block}>
            <AppText>{t('quitPlan.freeDays', { product, count: freeDays })}</AppText>
            <AppText variant="secondary">{t('quitPlan.freeDaysHelper')}</AppText>
          </View>
        ) : null}

        <View testID="quit.screen.how" style={styles.block}>
          <AppText variant="question" accessibilityRole="header">
            {t('quitPlan.howTitle')}
          </AppText>
          <AppText>{phase.kind === 'dayN' ? t('quitPlan.how.everyDay') : t('quitPlan.how.checkIn', { product })}</AppText>
          <AppText>{t('quitPlan.how.slips', { product })}</AppText>
          {pointsLine ? <AppText>{pointsLine}</AppText> : null}
        </View>

        <View testID="quit.screen.support">
          <AppText variant="secondary">{t('quitPlan.support')}</AppText>
        </View>

        <SecondaryButton label={t('quitPlan.changeDate')} onPress={onChangeDate} testID="quit.screen.changeDate" />
        <TextLink ref={stopLink} label={t('quitPlan.stopLink')} onPress={() => setIsStopOpen(true)} testID="quit.screen.stop" />
      </ScrollView>
      {stopSheet}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.item,
    padding: spacing.screenPadding,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.card,
  },
  marker: {
    width: 1,
    height: 1,
  },
  block: {
    gap: 4,
  },
  hero: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
  },
})
