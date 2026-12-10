import type { ScoreResult } from '@tothe100/core-scoring'
import { useRouter } from 'expo-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import { baselineDays, levelLabelKeys, pillarLabelKeys, radius, spacing, typography, type FocusIdea } from '../../consts'
import { knownLines, missingAreasForNumber, type KnownLine } from '../../firstScore'
import { useFirstScore, useOnboarding, useOnboardingNavigation, useThemeColors } from '../../hooks'
import { lateConsentParam, stepPaths } from '../../onboardingFlow'
import { AppText, OnboardingScreen, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'

const ringSize = 120

const ringNumberMaxScale = 1.25

type ScoreCardProps = { result: ScoreResult }

// One neutral colour for the ring, whatever the value: no colour coding and no red (score display rules).
// No counting animation at all, so reduced motion needs no special case.
const NumberCard = ({ result }: ScoreCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const counts = { count: result.measuredCount, total: result.totalPillars }

  return (
    <View
      accessible
      accessibilityLabel={t('onboarding.firstScore.a11yLabel', { score: result.score ?? 0, ...counts })}
      testID="onboarding.firstScore.score"
      style={styles.card}
    >
      <View style={[styles.ring, { borderColor: themeColors.accent }]}>
        {/* The number is already 44 pt; it grows less than body text so it stays inside the ring. */}
        <Text maxFontSizeMultiplier={ringNumberMaxScale} style={[styles.number, { color: themeColors.text }]}>
          {result.score}
        </Text>
      </View>
      <AppText>{t('onboarding.firstScore.outOf100')}</AppText>
      <AppText variant="question">{t('onboarding.firstScore.label')}</AppText>
      <AppText>{t('onboarding.firstScore.areasLine', counts)}</AppText>
      <AppText>{t('onboarding.firstScore.expectation', { days: baselineDays })}</AppText>
    </View>
  )
}

// Fewer than 6 areas: a segmented ring "X of 11" and no number (score display rules row 1b).
const BuildingCard = ({ result }: ScoreCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const counts = { count: result.measuredCount, total: result.totalPillars }
  const missing = missingAreasForNumber(result)

  return (
    <View
      accessible
      accessibilityLabel={t('onboarding.firstScore.buildingA11yLabel', { ...counts, missing })}
      testID="onboarding.firstScore.building"
      style={styles.card}
    >
      <View style={styles.segments}>
        {Array.from({ length: result.totalPillars }, (_, index) => (
          <View
            key={index}
            style={[
              styles.segment,
              { borderColor: themeColors.accent },
              index < result.measuredCount && { backgroundColor: themeColors.accent },
            ]}
          />
        ))}
      </View>
      <AppText variant="question">{t('onboarding.firstScore.buildingRing', counts)}</AppText>
      <AppText variant="question">{t('onboarding.firstScore.buildingLine')}</AppText>
      <AppText>{t('onboarding.firstScore.areasLine', counts)}</AppText>
      <AppText>{t('onboarding.firstScore.buildingHint', { missing })}</AppText>
    </View>
  )
}

const knownLineText = (t: TFunction, line: KnownLine): string => {
  const area = t(pillarLabelKeys[line.pillar])
  return 'fromSteps' in line
    ? t('onboarding.firstScore.knownFromSteps', { area })
    : t('onboarding.firstScore.knownLevel', { area, level: t(levelLabelKeys[line.level]) })
}

type RevealProps = { result: ScoreResult; firstStep: FocusIdea | null }

const Reveal = ({ result, firstStep }: RevealProps) => {
  const { t } = useTranslation()
  const lines = knownLines(result)

  return (
    <>
      {result.score === null ? <BuildingCard result={result} /> : <NumberCard result={result} />}
      {lines.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="question">{t('onboarding.firstScore.knownTitle')}</AppText>
          {lines.map((line) => (
            <AppText key={line.pillar}>{knownLineText(t, line)}</AppText>
          ))}
        </View>
      ) : null}
      {firstStep ? (
        <View style={styles.section} testID="onboarding.firstScore.firstStep">
          <AppText variant="question">{t('onboarding.firstScore.firstStepTitle')}</AppText>
          {/* The idea area detail would offer first, so Home shows what was chosen here (RF-33). */}
          <AppText>{t(firstStep.labelKey)}</AppText>
        </View>
      ) : null}
    </>
  )
}

// Screen 8, part 2: the first score and one first step. No trend, no "higher/lower" (score display rules row 1).
export const FirstScoreStep = () => {
  const { t } = useTranslation()
  const { update, goToStep } = useOnboarding()
  const router = useRouter()
  const { goNext } = useOnboardingNavigation('firstScore')
  const state = useFirstScore()
  const firstStep = state.status === 'ready' ? state.firstStep : null

  // "Make it my focus" keeps the idea; the weekly review store saves it as a real focus row once onboarding is
  // finished, so Home and focus detail show the idea, as after area detail (RF-33).
  const chooseFocus = (idea: FocusIdea | null) => {
    update((current) => ({ ...current, focusPillar: idea?.pillar ?? null, focusAction: idea?.id ?? null }))
    goNext()
  }

  // T8: screen 3 again, in its "late consent" mode. A "yes" goes on to screens 5-7, then back here with a score.
  const turnOnHealthData = () => {
    goToStep('consent')
    router.push({ pathname: stepPaths.consent, params: lateConsentParam })
  }

  const noConsentFooter = (
    <>
      <PrimaryButton label={t('onboarding.firstScore.turnOnHealth')} onPress={turnOnHealthData} testID="onboarding.firstScore.turnOnHealth" />
      <SecondaryButton label={t('common.notNow')} onPress={() => chooseFocus(null)} testID="onboarding.firstScore.notNow" />
    </>
  )

  const footer =
    state.status === 'noConsent' ? noConsentFooter : firstStep !== null ? (
      <>
        <PrimaryButton
          label={t('common.makeItMyFocus')}
          onPress={() => chooseFocus(firstStep)}
          testID="onboarding.firstScore.makeFocus"
        />
        <TextLink
          label={t('onboarding.firstScore.chooseLater')}
          onPress={() => chooseFocus(null)}
          testID="onboarding.firstScore.chooseLater"
        />
      </>
    ) : (
      <PrimaryButton label={t('common.continue')} onPress={() => chooseFocus(null)} testID="onboarding.firstScore.continue" />
    )

  return (
    <OnboardingScreen
      step="firstScore"
      testID="onboarding.firstScore"
      title={state.status === 'noConsent' ? t('onboarding.firstScore.noConsentTitle') : undefined}
      footer={state.status === 'loading' ? null : footer}
    >
      {state.status === 'loading' ? <StatusMessage text={t('onboarding.firstScore.loading')} /> : null}
      {/* T8: no ring, no number, no "X of 11", no first step: nothing is measured without consent. */}
      {state.status === 'noConsent' ? (
        <View testID="onboarding.firstScore.state.noConsent">
          <AppText>{t('onboarding.firstScore.noConsentBody')}</AppText>
        </View>
      ) : null}
      {state.status === 'ready' ? <Reveal result={state.result} firstStep={firstStep} /> : null}
    </OnboardingScreen>
  )
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: spacing.item,
  },
  ring: {
    width: ringSize,
    height: ringSize,
    borderRadius: ringSize / 2,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontSize: typography.scoreNumber,
    fontWeight: '700',
  },
  segments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
  },
  segment: {
    width: 18,
    height: 18,
    borderRadius: radius.button / 2,
    borderWidth: 2,
  },
  section: {
    gap: spacing.item,
  },
})
