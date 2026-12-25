import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { scoreRing } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ScoreRingFill =
  // Score: one neutral colour from 12 o'clock, clockwise, length = score ÷ 100.
  | { kind: 'fill'; fraction: number }
  // Fewer than 6 areas: equal segments with 2 pt gaps, the first `filled` drawn.
  | { kind: 'segments'; filled: number; total: number }
  // Consent off, or loading: the track only.
  | { kind: 'track' }

export type ScoreRingProps = {
  size: number
  stroke: number
  fill: ScoreRingFill
  children?: ReactNode
  testID?: string
}

type Arc = { start: number; sweep: number; filled: boolean }

type Piece = { angle: number; length: number; filled: boolean }

const fullCircle = 360

// Splits arcs into short straight pieces (at most 3.6 degrees each), so the ring looks round without SVG.
// TODO(Sulaman): draw with react-native-svg once it is added (needs a native rebuild); same shapes.
const piecesFor = (arcs: readonly Arc[], radius: number): Piece[] =>
  arcs.flatMap(({ start, sweep, filled }) => {
    const count = Math.max(1, Math.ceil(sweep / scoreRing.pieceDegrees))
    const step = sweep / count
    // A little longer than the arc step so neighbouring pieces overlap with no hairline gaps.
    const length = ((2 * Math.PI * radius * step) / fullCircle) * 1.15
    return Array.from({ length: count }, (_, index) => ({ angle: start + step * (index + 0.5), length, filled }))
  })

const arcsFor = (fill: ScoreRingFill, radius: number): Arc[] => {
  if (fill.kind === 'track') return []
  if (fill.kind === 'fill') {
    const sweep = Math.min(1, Math.max(0, fill.fraction)) * fullCircle
    return sweep > 0 ? [{ start: 0, sweep, filled: true }] : []
  }
  const segment = fullCircle / fill.total
  const gap = (scoreRing.segmentGap / (2 * Math.PI * radius)) * fullCircle
  return Array.from({ length: fill.total }, (_, index) => ({
    start: index * segment + gap / 2,
    sweep: segment - gap,
    filled: index < fill.filled,
  }))
}

// The score ring of Home's score card (build spec 3.1). Not focusable: the card's label describes it.
// No animation: a changed score is redrawn in place.
export const ScoreRing = ({ size, stroke, fill, children, testID }: ScoreRingProps) => {
  const themeColors = useThemeColors()
  const radius = (size - stroke) / 2
  const center = size / 2
  const pieces = piecesFor(arcsFor(fill, radius), radius)
  // Segments show their own track pieces, so the gaps stay visible.
  const showsTrackCircle = fill.kind !== 'segments'

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      {showsTrackCircle ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: stroke, borderColor: themeColors.ringTrack }]} />
      ) : null}
      {pieces.map((piece, index) => {
        const radians = (piece.angle * Math.PI) / 180
        return (
          <View
            key={index}
            style={{
              position: 'absolute',
              width: piece.length,
              height: stroke,
              left: center + radius * Math.sin(radians) - piece.length / 2,
              top: center - radius * Math.cos(radians) - stroke / 2,
              backgroundColor: piece.filled ? themeColors.scoreArc : themeColors.ringTrack,
              transform: [{ rotate: `${piece.angle}deg` }],
            }}
          />
        )
      })}
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
