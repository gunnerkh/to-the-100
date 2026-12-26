import type { ScoreResult } from '@tothe100/core-scoring'
import { useRouter } from 'expo-router'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { baselineDays, levelLabelKeys, pillarLabelKeys, spacing, type FocusIdea } from '../../consts'
import { knownLines, promisedAreasFor, type KnownLine } from '../../firstScore'
import { homeLayoutFor } from '../../homeState'
import { useFirstScore, useOnboarding, useOnboardingNavigation } from '../../hooks'
import { lateConsentParam, stepPaths } from '../../onboardingFlow'
import { buildingA11y, buildingText, ScoreSun } from '../HomeScreen'
import { AppText, OnboardingScreen, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'

type ScoreCardProps = { result: ScoreResult }

// The same sun as Home's, in one neutral colour whatever the value: no colour coding and no red (score display rules).
// No counting animation at all, so reduced motion needs no special case.
const NumberCard = ({ result }: ScoreCardProps) => {
  const { t } = useTranslation()
  const layout = homeLayoutFor(useWindowDimensions().fontScale)
  const counts = { count: result.measuredCount, total: result.totalPillars }

  return (
    <View
      accessible
      accessibilityLabel={t('onboarding.firstScore.a11yLabel', { score: result.score ?? 0, ...counts })}
      testID="onboarding.firstScore.score"
      style={styles.card}
    >
      <ScoreSun card={{ kind: 'number', score: result.score ?? 0 }} layout={layout} testID="onboarding.firstScore.ring" />
      <AppText>{t('onboarding.firstScore.outOf100')}</AppText>
      <AppText variant="question">{t('onboarding.firstScore.label')}</AppText>
      <AppText>{t('onboarding.firstScore.areasLine', counts)}</AppText>
      <AppText>{t('onboarding.firstScore.expectation', { days: baselineDays })}</AppText>
    </View>
  )
}

// Fewer than 6 areas: a segmented ring "X of 11" and no number (score display rules row 1b). "Add {missing} more" only
// when that many areas that count at once are left.
const BuildingCard = ({ result }: ScoreCardProps) => {
  const { t } = useTranslation()
  const layout = homeLayoutFor(useWindowDimensions().fontScale)
  const counts = { count: result.measuredCount, total: result.totalPillars }
  const missing = promisedAreasFor(result)
  const building = { measured: result.measuredCount, total: result.totalPillars, missing }

  return (
    <View
      accessible
      accessibilityLabel={missing === null ? buildingA11y(t, building) : t('onboarding.firstScore.buildingA11yLabel', { ...counts, missing })}
      testID="onboarding.firstScore.building"
      style={styles.card}
    >
      <ScoreSun
        card={{ kind: 'building', measured: result.measuredCount, total: result.totalPillars }}
        layout={layout}
        testID="onboarding.firstScore.ring"
      />
      {missing === null ? (
        <>
          <AppText variant="question">{buildingText(t, building)}</AppText>
          <AppText>{t('pillar.detail.addHelper')}</AppText>
        </>
      ) : (
        <>
          <AppText variant="question">{t('onboarding.firstScore.buildingLine')}</AppText>
          <AppText>{t('onboarding.firstScore.areasLine', counts)}</AppText>
          <AppText>{t('onboarding.firstScore.buildingHint', { missing })}</AppText>
        </>
      )}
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
  section: {
    gap: spacing.item,
  },
})
