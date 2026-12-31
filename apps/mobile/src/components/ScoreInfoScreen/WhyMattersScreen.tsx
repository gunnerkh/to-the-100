import { countsSteps, type PillarId } from '@tothe100/core-scoring'
import type { TranslationKey } from '@tothe100/core-i18n'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { pillarLabelKeys, researchSources, spacing } from '../../consts'
import { useOnboarding, useThemeColors } from '../../hooks'
import type { OpenAreaLink } from '../AreaDetailScreen'
import { AppText, TextLink } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { useEvidenceLine } from './ScoreInfoScreen'

export type WhyMattersScreenProps = {
  pillar: PillarId
  onOpen: OpenAreaLink
  onBack: () => void
}

// Why this matters (pillar-detail 12). The why lines wait for Dr. Fatima's sign-off before release (F9).
// TODO(Sulaman): source rows open the DOI in the in-app browser ("Needs internet" offline) once the content file has DOIs.
export const WhyMattersScreen = ({ pillar, onOpen, onBack }: WhyMattersScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { wheelchair } = useOnboarding().answers.profile
  const evidence = useEvidenceLine()(pillar)
  // The usual text names walking and steps.
  const whyKey = pillar === 'activity' && !countsSteps(wheelchair) ? 'pillar.activity.whyGeneral' : (`pillar.${pillar}.why` as TranslationKey)

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="area.why" contentContainerStyle={[styles.content, { paddingTop: spacing.item, paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={onBack} testID="area.why.back">
          <AppText variant="title" testID="area.why.title">
            {t('pillar.why.title', { area: t(pillarLabelKeys[pillar]) })}
          </AppText>
        </TopBar>
        <AppText testID="area.why.text">{t(whyKey)}</AppText>
        <View testID="area.why.evidence" accessible style={styles.lines}>
          <AppText>{evidence.label}</AppText>
          <AppText variant="secondary">{evidence.meaning}</AppText>
        </View>
        <View style={styles.lines}>
          <AppText variant="question">{t('pillar.why.sourcesTitle')}</AppText>
          {researchSources[pillar].map((source, index) => (
            <AppText key={source} variant="secondary" testID={`area.why.source${index}`}>
              {source}
            </AppText>
          ))}
        </View>
        <TextLink label={t('scoreInfo.title')} onPress={() => onOpen({ to: 'howScoreWorks' })} testID="area.why.howScoreWorks" />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.section,
  },
  lines: {
    gap: spacing.item,
  },
})
