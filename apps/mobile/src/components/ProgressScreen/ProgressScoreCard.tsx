import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { keepWordsWhole } from '../../japaneseBreaks'
import type { HomeLayout, ScoreCardView } from '../../homeState'
import { ScoreRingBlock, scoreCardA11yLabel, scoreRowStyles, ScoreStatusLine, statusLineFor, trendIconFor } from '../HomeScreen'
import { AppText, StatusMessage, TextLink } from '../OnboardingParts'

export type ProgressScoreCardProps = {
  card: ScoreCardView
  layout: HomeLayout
  failed: boolean
  onRetry: () => void
  onOpenConsent: () => void
}

// Home's score and its line, without Home's links: "Why your score moved" is the next row.
export const ProgressScoreCard = ({ card, layout, failed, onRetry, onOpenConsent }: ProgressScoreCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const cardStyle = [styles.card, { backgroundColor: themeColors.card }]

  if (failed) {
    return (
      <View style={cardStyle} testID="progress.score">
        <StatusMessage text={t('checkIn.loadError')} testID="progress.score.error" />
        <TextLink isFlush label={t('common.tryAgain')} onPress={onRetry} testID="progress.score.tryAgain" />
      </View>
    )
  }

  const isOff = card.kind === 'off' || card.kind === 'paused'
  const line = statusLineFor(t, card)
  return (
    <View style={cardStyle} testID="progress.score">
      <View style={scoreRowStyles[layout]} {...(isOff ? null : { accessible: true, accessibilityLabel: scoreCardA11yLabel(t, card) })} testID={`progress.score.state.${card.kind}`}>
        <ScoreRingBlock card={card} layout={layout} testID="progress.score.ring" />
        <View style={layout === 'large' ? styles.text : styles.textBeside}>
          <AppText variant="strong">{t('home.score.label')}</AppText>
          {line === null ? null : isOff ? (
            <TextLink
              isFlush
              role="link"
              label={line}
              accessibilityLabel={t(card.kind === 'off' ? 'home.score.a11y.off' : 'home.score.a11y.paused')}
              onPress={onOpenConsent}
              testID="progress.score.consent"
            />
          ) : (
            <ScoreStatusLine text={keepWordsWhole(line)} icon={card.kind === 'number' ? trendIconFor(card.status) : null} testID="progress.score.status" iconTestID="progress.score.trendIcon" />
          )}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  text: {
    gap: 4,
  },
  textBeside: {
    flex: 1,
    gap: 4,
  },
})
