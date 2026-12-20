import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { largestTextFontScale, maxFontSizeMultiplier, scoreRing, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import { ScoreRing, type ScoreRingFill } from './ScoreRing'

// What the ring shows: Home's score card states, and the two step 1 of the weekly review uses (number and building).
export type ScoreRingCard =
  | { kind: 'loading' }
  | { kind: 'off' }
  | { kind: 'building'; measured: number; total: number }
  | { kind: 'number'; score: number }

export type ScoreRingBlockProps = {
  card: ScoreRingCard
  layout: HomeLayout
  testID?: string
  numberTestID?: string
}

const ringFillFor = (card: ScoreRingCard): ScoreRingFill => {
  if (card.kind === 'number') return { kind: 'fill', fraction: card.score / 100 }
  if (card.kind === 'building') return { kind: 'segments', filled: card.measured, total: card.total }
  return { kind: 'track' }
}

type RingContentProps = { card: ScoreRingCard; layout: HomeLayout; numberTestID?: string }

// What sits inside the ring: the number (with "out of 100" at default text), "X of 11", or nothing.
// These sizes are fixed by the spec, so they don't follow the text size setting (the ring would overflow).
const RingContent = ({ card, layout, numberTestID }: RingContentProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const sizes = scoreRing[layout]

  if (card.kind === 'number') {
    const numberSize = layout === 'large' && fontScale >= largestTextFontScale ? scoreRing.largestNumberSize : sizes.numberSize
    return (
      <>
        <Text allowFontScaling={false} testID={numberTestID} style={[styles.number, { fontSize: numberSize, color: themeColors.text }]}>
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

// The score ring with what goes in and beside it, shared by Home's score card and weekly review step 1.
// Large text (build spec 3, large-text layout): the bigger ring with the number alone, and "out of 100" beside it as
// text that grows with the setting, so nothing is cut at the ring's edge.
export const ScoreRingBlock = ({ card, layout, testID, numberTestID }: ScoreRingBlockProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const sizes = scoreRing[layout]

  const ring = (
    <ScoreRing size={sizes.size} stroke={sizes.stroke} fill={ringFillFor(card)} testID={testID}>
      <RingContent card={card} layout={layout} numberTestID={numberTestID} />
    </ScoreRing>
  )

  if (layout === 'default') return ring
  return (
    <View style={styles.ringBeside}>
      {ring}
      {card.kind === 'number' ? (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.secondary, { color: themeColors.secondaryText }]}>
          {t('home.score.outOf100')}
        </Text>
      ) : null}
    </View>
  )
}

// The row around the ring and the text: side by side at default text, the ring block above the text at large text.
export const scoreRowStyles = StyleSheet.create({
  default: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  large: {
    gap: spacing.item,
  },
})

const styles = StyleSheet.create({
  ringBeside: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  number: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
})
