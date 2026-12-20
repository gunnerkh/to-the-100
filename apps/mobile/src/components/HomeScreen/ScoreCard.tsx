import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { largestTextFontScale, maxFontSizeMultiplier, radius, scoreRing, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout, ScoreCardView } from '../../homeState'
import { StatusMessage, TextLink } from '../OnboardingParts'
import { ScoreRing, type ScoreRingFill } from './ScoreRing'
import { ScoreStatusLine, trendIconFor, useStatusLineHeight } from './ScoreStatusLine'
import { keepNameTogether, scoreCardA11yLabel, statusLineFor } from './scoreText'
import { SeeWhyLink } from './SeeWhyLink'
import type { OpenHomeLink } from './types'

export type ScoreCardProps = {
  card: ScoreCardView
  layout: HomeLayout
  // The check-in store could not be opened, so there is no score to show.
  failed: boolean
  onOpen: OpenHomeLink
}

const ringFillFor = (card: ScoreCardView): ScoreRingFill => {
  if (card.kind === 'number') return { kind: 'fill', fraction: card.score / 100 }
  if (card.kind === 'building') return { kind: 'segments', filled: card.measured, total: card.total }
  return { kind: 'track' }
}

const cardTarget = (card: ScoreCardView) => {
  if (card.kind === 'off') return { to: 'scoreConsent' } as const
  if (card.kind === 'building') return { to: 'areasToAdd' } as const
  return { to: 'howScoreWorks' } as const
}

type RingContentProps = { card: ScoreCardView; layout: HomeLayout }

// What sits inside the ring: the number (with "out of 100" at default text), "X of 11", or nothing.
// These sizes are fixed by the spec, so they don't follow the text size setting (the ring would overflow).
const RingContent = ({ card, layout }: RingContentProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const sizes = scoreRing[layout]

  if (card.kind === 'number') {
    const numberSize = layout === 'large' && fontScale >= largestTextFontScale ? scoreRing.largestNumberSize : sizes.numberSize
    return (
      <>
        <Text allowFontScaling={false} testID="home.score.number" style={[styles.number, { fontSize: numberSize, color: themeColors.text }]}>
          {card.score}
        </Text>
        {layout === 'default' ? (
          <Text allowFontScaling={false} style={{ fontSize: sizes.smallSize, color: themeColors.secondaryText }}>
            {t('home.score.outOf100')}
          </Text>
        ) : null}
      </>
    )
  }
  if (card.kind === 'building') {
    return (
      <>
        <Text allowFontScaling={false} style={[styles.number, { fontSize: sizes.buildingSize, color: themeColors.text }]}>
          {card.measured}
        </Text>
        <Text allowFontScaling={false} style={{ fontSize: sizes.smallSize, color: themeColors.secondaryText }}>
          {t('home.score.ringTotal', { total: card.total })}
        </Text>
      </>
    )
  }
  return null
}

const testIdFor: Record<ScoreCardView['kind'], string> = {
  loading: 'home.score.state.loading',
  off: 'home.score.state.off',
  building: 'home.score.state.building',
  number: 'home.score.state.number',
}

// Home's score card, slot B (build spec 3; score display rules decision table and H1, H3-H7).
export const ScoreCard = ({ card, layout, failed, onOpen }: ScoreCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { lineHeight } = useStatusLineHeight()
  const sizes = scoreRing[layout]
  const isLarge = layout === 'large'

  if (failed) {
    return (
      <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.score">
        <StatusMessage text={t('checkIn.loadError')} testID="home.score.state.error" />
      </View>
    )
  }

  const status = card.kind === 'number' ? card.status : null
  const icon = status ? trendIconFor(status) : null
  const statusLine = statusLineFor(t, card)
  // Third line: "8 of 11 areas · How it works" at default text; "How it works" alone at large text.
  const thirdLine = card.kind === 'number' ? (isLarge ? t('home.score.howItWorks') : t('home.score.areas', { count: card.measured, total: card.total })) : null

  const ring = (
    <ScoreRing size={sizes.size} stroke={sizes.stroke} fill={ringFillFor(card)} testID="home.score.ring">
      <RingContent card={card} layout={layout} />
    </ScoreRing>
  )

  const text = (
    <View style={[styles.textColumn, isLarge && styles.textColumnLarge]}>
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.text }]}>
        {keepNameTogether(t('home.score.label'))}
      </Text>
      {statusLine === null ? (
        <View style={[styles.skeleton, { height: lineHeight, backgroundColor: themeColors.surface }]} testID="home.score.status.pending" />
      ) : (
        <ScoreStatusLine text={statusLine} icon={icon} testID="home.score.status" iconTestID="home.score.trendIcon" />
      )}
      {thirdLine ? (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} testID="home.score.areas" style={[styles.secondary, { color: themeColors.secondaryText }]}>
          {thirdLine}
        </Text>
      ) : null}
    </View>
  )

  const seeWhatChanged = status?.kind === 'updated'
  // In the building and consent-off states the card goes elsewhere, so "How it works" is its own link.
  const ownHowItWorks = card.kind === 'building' || card.kind === 'off'

  return (
    <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.score">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={scoreCardA11yLabel(t, card)}
        disabled={card.kind === 'loading'}
        onPress={() => onOpen(cardTarget(card))}
        testID={testIdFor[card.kind]}
        style={({ pressed }) => [isLarge ? styles.stack : styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
        {isLarge ? (
          <View style={styles.ringBeside}>
            {ring}
            {card.kind === 'number' ? (
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.secondary, { color: themeColors.secondaryText }]}>
                {t('home.score.outOf100')}
              </Text>
            ) : null}
          </View>
        ) : (
          ring
        )}
        {text}
      </Pressable>
      {status?.kind === 'trend' ? <SeeWhyLink trend={status} onOpen={onOpen} testID="home.score.seeWhy" /> : null}
      {seeWhatChanged ? (
        <TextLink role="link" label={t('home.score.seeWhatChanged')} onPress={() => onOpen({ to: 'whatChanged' })} testID="home.score.seeWhatChanged" />
      ) : null}
      {ownHowItWorks ? (
        <TextLink role="link" label={t('home.score.howItWorks')} onPress={() => onOpen({ to: 'howScoreWorks' })} testID="home.score.howItWorks" />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  stack: {
    gap: spacing.item,
  },
  ringBeside: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  textColumn: {
    flex: 1,
    gap: 4,
  },
  textColumnLarge: {
    flex: 0,
  },
  number: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.3,
    fontWeight: '700',
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
  skeleton: {
    width: '80%',
    borderRadius: 4,
  },
})
