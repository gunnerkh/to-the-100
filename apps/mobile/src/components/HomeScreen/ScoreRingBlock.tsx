import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native'
import { largestTextFontScale, lineHeights, maxFontSizeMultiplier, scoreRing, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import { ScoreRing, type ScoreRingFill } from './ScoreRing'

// What the ring shows: Home's score card states, and the two step 1 of the weekly review uses (number and building).
export type ScoreRingCard =
  | { kind: 'loading' }
  | { kind: 'off' }
  | { kind: 'paused' }
  | { kind: 'building'; measured: number; total: number }
  // Home's building card with no area yet: the empty ring, without a number.
  | { kind: 'empty' }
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

// What sits inside the ring: the number alone, "X of 11", or nothing. "out of 100" is never inside (build spec 3.1,
// "out of 100" placement): it touched the ring line at every text size. These sizes are fixed by the spec, so they
// don't follow the text size setting (the ring would overflow).
const RingContent = ({ card, layout, numberTestID }: RingContentProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const sizes = scoreRing[layout]

  const numberSize = layout === 'large' && fontScale >= largestTextFontScale ? scoreRing.largestNumberSize : sizes.numberSize
  if (card.kind === 'number') {
    return (
      <Text allowFontScaling={false} testID={numberTestID} style={[styles.number, { fontSize: numberSize, color: themeColors.text }]}>
        {card.score}
      </Text>
    )
  }
  if (card.kind === 'loading') {
    // Room for the number at the size it will have (the stacked 200% size included), never shown or read: never a 0.
    return (
      <Text
        allowFontScaling={false}
        accessibilityElementsHidden
        importantForAccessibility="no"
        testID={numberTestID ? `${numberTestID}.room` : undefined}
        style={[styles.number, styles.invisible, { fontSize: numberSize }]}
      >
        {numberRoomSample}
      </Text>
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

// The widest number the ring holds, for the loading card's room.
const numberRoomSample = '100'

// "out of 100" under or beside the ring. While loading it keeps its room, never shown or read (RF-119). Under the ring
// the card's label already says it, so screen readers skip it there.
type OutOf100Props = { isRoom: boolean; isHidden: boolean; style?: StyleProp<TextStyle>; testID?: string }
const OutOf100 = ({ isRoom, isHidden, style, testID }: OutOf100Props) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const hide = isRoom || isHidden
  return (
    <Text
      accessibilityElementsHidden={hide}
      importantForAccessibility={hide ? 'no' : 'auto'}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      testID={testID}
      style={[styles.secondary, style, { color: themeColors.secondaryText }, isRoom && styles.invisible]}
    >
      {t('home.score.outOf100')}
    </Text>
  )
}

// The score ring with what goes in, under and beside it, shared by Home's score card and weekly review step 1.
// "out of 100" is secondary text that grows with the setting, so nothing is cut at the ring's edge (build spec 3.1):
// - below 150%: under the 88 pt ring, centred, one line. When it is wider than the ring (AZ at about 135%) the block
//   widens to it and the text column beside takes the rest. The card's label already says it, so screen readers skip it.
// - 150% and up (large-text layout): the bigger ring, with "out of 100" beside it.
// The loading card is laid out like a number, with the number and "out of 100" invisible, so the card never grows when
// the score arrives (rule 8; Halimat, RF-119).
export const ScoreRingBlock = ({ card, layout, testID, numberTestID }: ScoreRingBlockProps) => {
  const sizes = scoreRing[layout]
  const hasOutOf100 = card.kind === 'number' || card.kind === 'loading'
  const isRoom = card.kind === 'loading'
  const outOf100TestID = testID ? `${testID}.outOf100${isRoom ? '.room' : ''}` : undefined

  const ring = (
    <ScoreRing size={sizes.size} stroke={sizes.stroke} fill={ringFillFor(card)} testID={testID}>
      <RingContent card={card} layout={layout} numberTestID={numberTestID} />
    </ScoreRing>
  )

  if (layout === 'default') {
    if (!hasOutOf100) return ring
    return (
      <View style={styles.ringAbove}>
        {ring}
        <OutOf100 isRoom={isRoom} isHidden style={styles.underRing} testID={outOf100TestID} />
      </View>
    )
  }
  return (
    <View style={styles.ringBeside}>
      {ring}
      {hasOutOf100 ? <OutOf100 isRoom={isRoom} isHidden={false} testID={outOf100TestID} /> : null}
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
  ringAbove: {
    alignItems: 'center',
    gap: scoreRing.default.outOf100Gap,
  },
  underRing: {
    textAlign: 'center',
  },
  ringBeside: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  number: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
  invisible: {
    opacity: 0,
  },
})
