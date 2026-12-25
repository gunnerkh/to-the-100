import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, scoreRing, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import { ScoreRing, type ScoreRingFill } from './ScoreRing'

// What the ring shows: Home's score card states, and the two step 1 of the weekly review uses (number and building).
export type ScoreRingCard =
  | { kind: 'loading' }
  | { kind: 'off' }
  | { kind: 'paused' }
  // With no area yet: the young plant, without a number.
  | { kind: 'building'; measured: number; total: number }
  | { kind: 'number'; score: number }

export type ScoreSunProps = {
  card: ScoreRingCard
  layout: HomeLayout
  testID?: string
  numberTestID?: string
}

export type ScoreRingBlockProps = ScoreSunProps

const ringFillFor = (card: ScoreRingCard): ScoreRingFill => {
  if (card.kind === 'number') return { kind: 'score', score: card.score }
  if (card.kind === 'building') return card.measured === 0 ? { kind: 'sprout' } : { kind: 'segments', filled: card.measured, total: card.total }
  if (card.kind === 'paused') return { kind: 'paused' }
  return { kind: 'track' }
}

type RingContentProps = { card: ScoreRingCard; layout: HomeLayout; numberTestID?: string }

// What sits inside the ring: the number alone, "X of 11", or nothing. "out of 100" is never inside (build spec 3.1,
// "out of 100" placement). These sizes are fixed by the spec, so they
// don't follow the text size setting (the ring would overflow).
const RingContent = ({ card, layout, numberTestID }: RingContentProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const sizes = scoreRing[layout]

  if (card.kind === 'number') {
    return (
      <Text allowFontScaling={false} testID={numberTestID} style={[styles.number, { fontSize: sizes.numberSize, color: themeColors.onSun }]}>
        {card.score}
      </Text>
    )
  }
  if (card.kind === 'loading') {
    // Room for the number at the size it will have, never shown or read: never a 0.
    return (
      <Text
        allowFontScaling={false}
        accessibilityElementsHidden
        importantForAccessibility="no"
        testID={numberTestID ? `${numberTestID}.room` : undefined}
        style={[styles.number, styles.invisible, { fontSize: sizes.numberSize }]}
      >
        {numberRoomSample}
      </Text>
    )
  }
  if (card.kind === 'building' && card.measured > 0) {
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

// The sun, or the ring in its other states, with what goes inside it. The first score shows it on its own.
export const ScoreSun = ({ card, layout, testID, numberTestID }: ScoreSunProps) => (
  <ScoreRing size={scoreRing[layout].size} fill={ringFillFor(card)} testID={testID}>
    <RingContent card={card} layout={layout} numberTestID={numberTestID} />
  </ScoreRing>
)

// The score sun with what goes under and beside it, shared by Home's score card and weekly review step 1.
// "out of 100" is secondary text that grows with the setting, so nothing is cut at the ring's edge (build spec 3.1):
// - below 150%: under the ring, centred, one line. When it is wider than the ring (AZ at about 135%) the block
//   widens to it and the text column beside takes the rest. The card's label already says it, so screen readers skip it.
// - 150% and up (large-text layout): the bigger ring, with "out of 100" beside it, or under it where it doesn't fit.
// The loading card is laid out like a number, with the number and "out of 100" invisible, so the card never grows when
// the score arrives (rule 8; Halimat, RF-119).
export const ScoreRingBlock = ({ card, layout, testID, numberTestID }: ScoreRingBlockProps) => {
  const hasOutOf100 = card.kind === 'number' || card.kind === 'loading'
  const isRoom = card.kind === 'loading'
  const outOf100TestID = testID ? `${testID}.outOf100${isRoom ? '.room' : ''}` : undefined

  const ring = <ScoreSun card={card} layout={layout} testID={testID} numberTestID={numberTestID} />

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
    gap: scoreRing.outOf100Gap,
  },
  underRing: {
    textAlign: 'center',
  },
  ringBeside: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.card,
    rowGap: scoreRing.outOf100Gap,
  },
  number: {
    includeFontPadding: false,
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
