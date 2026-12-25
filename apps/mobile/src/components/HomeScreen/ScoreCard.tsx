import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, radius, scoreRing, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout, ScoreCardView } from '../../homeState'
import { keepWordsWhole } from '../../japaneseBreaks'
import { StatusMessage, TextLink, TextLinkRoom } from '../OnboardingParts'
import { ScoreRingBlock, scoreRowStyles } from './ScoreRingBlock'
import { ScoreStatusLine, trendIconFor, useStatusLineHeight } from './ScoreStatusLine'
import { areasLineFor, keepsSeeWhatChangedRoom, keepsSeeWhyRoom, scoreCardA11yLabel, statusLineFor, statusLinkPartFor, waitingStatusSample } from './scoreText'
import { SeeWhyLink } from './SeeWhyLink'
import type { OpenHomeLink } from './types'

export type ScoreCardProps = {
  card: ScoreCardView
  layout: HomeLayout
  // The check-in store could not be opened, or the quit plan's first read failed, so there is no score to show.
  failed: boolean
  // With `failed`: Try again, the same link as the Today card's (the quit plan's read; the Today card retries the check-in).
  onRetry?: () => void
  onOpen: OpenHomeLink
}

const cardTarget = (card: ScoreCardView) => {
  if (card.kind === 'off' || card.kind === 'paused') return { to: 'scoreConsent' } as const
  return { to: 'howScoreWorks' } as const
}

const testIdFor: Record<ScoreCardView['kind'], string> = {
  loading: 'home.score.state.loading',
  off: 'home.score.state.off',
  paused: 'home.score.state.paused',
  building: 'home.score.state.building',
  number: 'home.score.state.number',
}

// Home's score card, slot B (build spec 3; score display rules decision table and H1, H3-H7).
export const ScoreCard = ({ card, layout, failed, onRetry, onOpen }: ScoreCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { lineHeight } = useStatusLineHeight()
  const isLarge = layout === 'large'

  if (failed) {
    return (
      <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="home.score">
        <StatusMessage text={t('checkIn.loadError')} testID="home.score.state.error" />
        {onRetry ? <TextLink label={t('common.tryAgain')} onPress={onRetry} testID="home.score.tryAgain" /> : null}
      </View>
    )
  }

  const status = card.kind === 'number' ? card.status : null
  const icon = status ? trendIconFor(status) : null
  const statusLine = statusLineFor(t, card)
  // Third line: "8 of 11 areas · How it works" at default text; "How it works" alone at large text. While loading, its
  // room only (RF-119).
  const thirdLine = areasLineFor(t, card, isLarge)
  const isLoading = card.kind === 'loading'

  const text = (
    <View style={[styles.textColumn, isLarge && styles.textColumnLarge]}>
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {t('home.score.label')}
      </Text>
      {statusLine === null ? (
        // The grey bar sits over an invisible copy of the line that most likely comes next, so the card does not change
        // height when the real line appears, at any text size; the copy wraps like it and is never clipped.
        <View testID="home.score.status.pending">
          <View style={styles.invisible} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <ScoreStatusLine
              text={keepWordsWhole(waitingStatusSample(t, card))}
              icon={keepsSeeWhyRoom(card) ? 'arrow-down' : null}
              testID="home.score.status.sample"
              iconTestID="home.score.trendIcon.sample"
            />
          </View>
          <View style={[styles.skeleton, { height: lineHeight, backgroundColor: themeColors.surface }]} testID="home.score.status.skeleton" />
        </View>
      ) : (
        <ScoreStatusLine text={keepWordsWhole(statusLine)} linkPart={statusLinkPartFor(t, card)} icon={icon} testID="home.score.status" iconTestID="home.score.trendIcon" />
      )}
      {thirdLine ? (
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          accessibilityElementsHidden={isLoading}
          importantForAccessibility={isLoading ? 'no-hide-descendants' : 'auto'}
          testID={isLoading ? 'home.score.areas.room' : 'home.score.areas'}
          style={[styles.secondary, { color: themeColors.secondaryText }, isLoading && styles.invisible]}
        >
          {keepWordsWhole(thirdLine)}
        </Text>
      ) : null}
    </View>
  )

  const seeWhatChanged = status?.kind === 'updated'
  // The building card isn't tappable, and the consent-off and paused cards go elsewhere, so "How it works" is its own link.
  const ownHowItWorks = card.kind === 'building' || card.kind === 'off' || card.kind === 'paused'

  const hasLinks = keepsSeeWhyRoom(card) || keepsSeeWhatChangedRoom(card) || seeWhatChanged || ownHowItWorks || (status?.kind === 'trend' && status.seeWhy)

  const content = (
    <>
      <ScoreRingBlock
        card={card}
        layout={layout}
        testID="home.score.ring"
        numberTestID="home.score.number"
      />
      {text}
    </>
  )

  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="home.score">
      {card.kind === 'building' ? (
        // TODO(Sulaman): opens Areas to add once that screen exists; until then it isn't a button.
        <View accessible accessibilityLabel={scoreCardA11yLabel(t, card)} testID={testIdFor.building} style={scoreRowStyles[layout]}>
          {content}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={scoreCardA11yLabel(t, card)}
          disabled={card.kind === 'loading'}
          onPress={() => onOpen(cardTarget(card))}
          testID={testIdFor[card.kind]}
          style={({ pressed }) => [scoreRowStyles[layout], { opacity: pressed ? 0.7 : 1 }]}
        >
          {content}
        </Pressable>
      )}
      {/* The links start where the text above them starts, beside the ring; at large text that is the card's edge. */}
      {hasLinks ? (
        <View style={isLarge ? null : styles.besideRing}>
          {keepsSeeWhyRoom(card) ? (
            // Room for "See why", which a fall or an added or paused area brings (rows 7 and 8): never shown, read, tapped or
            // focused (a plain box and text, no Pressable, so an Android keyboard or D-pad cannot reach it either).
            <View
              style={styles.invisible}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="home.score.seeWhy.room"
            >
              <TextLinkRoom isFlush label={t('home.score.seeWhy')} testID="home.score.seeWhy.room.link" />
            </View>
          ) : null}
          {keepsSeeWhatChangedRoom(card) ? (
            // Room for "See what changed" when "Scoring updated" comes next (row 6), the same way.
            <View
              style={styles.invisible}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              testID="home.score.seeWhatChanged.room"
            >
              <TextLinkRoom isFlush label={t('home.score.seeWhatChanged')} testID="home.score.seeWhatChanged.room.link" />
            </View>
          ) : null}
          {status?.kind === 'trend' ? <SeeWhyLink trend={status} onOpen={onOpen} testID="home.score.seeWhy" /> : null}
          {seeWhatChanged ? (
            <TextLink isFlush role="link" label={t('home.score.seeWhatChanged')} onPress={() => onOpen({ to: 'whatChanged' })} testID="home.score.seeWhatChanged" />
          ) : null}
          {ownHowItWorks ? (
            <TextLink isFlush role="link" label={keepWordsWhole(t('home.score.howItWorks'))} accessibilityLabel={t('home.score.howItWorks')} onPress={() => onOpen({ to: 'howScoreWorks' })} testID="home.score.howItWorks" />
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  besideRing: {
    paddingStart: scoreRing.default.size + spacing.card,
  },
  textColumn: {
    flex: 1,
    gap: 4,
  },
  textColumnLarge: {
    flex: 0,
  },
  label: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
  invisible: {
    opacity: 0,
  },
  skeleton: {
    position: 'absolute',
    top: 0,
    start: 0,
    width: '80%',
    borderRadius: 4,
  },
})
