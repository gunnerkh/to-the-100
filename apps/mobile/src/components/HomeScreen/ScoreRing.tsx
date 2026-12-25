import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Circle, G, Rect } from 'react-native-svg'
import { scoreRing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { ringRadiusFor, scoreArcFor, segmentArcsFor, sunRadiusFor, type RingArc } from '../../scoreSun'
import { Sprout } from '../Drawings'

export type ScoreRingFill =
  // The sun, and the exact score as an arc from 12 o'clock, clockwise.
  | { kind: 'score'; score: number }
  // Fewer than 6 areas: equal segments with 2 pt gaps, the first `filled` drawn.
  | { kind: 'segments'; filled: number; total: number }
  // No area yet: a young plant.
  | { kind: 'sprout' }
  // Two bars.
  | { kind: 'paused' }
  // Consent off, or loading: the track only.
  | { kind: 'track' }

export type ScoreRingProps = {
  size: number
  fill: ScoreRingFill
  children?: ReactNode
  testID?: string
}

type ArcProps = { arc: RingArc; radius: number; color: string; isRound?: boolean; testID?: string }

// Part of the ring: one dash as long as the arc, turned to where it starts (a circle's line starts at 3 o'clock).
const Arc = ({ arc, radius, color, isRound = false, testID }: ArcProps) => {
  const around = 2 * Math.PI * radius
  return (
    <Circle
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth={scoreRing.stroke}
      strokeLinecap={isRound ? 'round' : 'butt'}
      strokeDasharray={[(around * arc.sweep) / 360, around]}
      transform={`rotate(${arc.start - 90})`}
      testID={testID}
    />
  )
}

type InsideProps = { fill: ScoreRingFill; size: number; testID?: string }

const Inside = ({ fill, size, testID }: InsideProps) => {
  const themeColors = useThemeColors()
  const radius = ringRadiusFor(size)
  // The drawings are 160 wide.
  const scale = size / 160

  switch (fill.kind) {
    case 'score': {
      const arc = scoreArcFor(fill.score, size)
      return (
        <>
          <Circle r={sunRadiusFor(fill.score, size)} fill={themeColors.sun} testID={testID ? `${testID}.sun` : undefined} />
          {arc ? <Arc arc={arc} radius={radius} color={themeColors.scoreArc} isRound={arc.isRound} testID={testID ? `${testID}.arc` : undefined} /> : null}
        </>
      )
    }
    case 'segments':
      return segmentArcsFor(fill.total, size).map((arc, index) => (
        <Arc key={arc.start} arc={arc} radius={radius} color={index < fill.filled ? themeColors.scoreArc : themeColors.ringTrack} />
      ))
    case 'sprout':
      return (
        <G testID={testID ? `${testID}.sprout` : undefined}>
          <Sprout x={0} y={4 * scale} scale={1.15 * scale} />
        </G>
      )
    case 'paused':
      return (
        <G transform={`scale(${scale})`} fill={themeColors.secondaryText} testID={testID ? `${testID}.paused` : undefined}>
          <Rect x={-17} y={-22} width={11} height={44} rx={5.5} />
          <Rect x={6} y={-22} width={11} height={44} rx={5.5} />
        </G>
      )
    case 'track':
      return null
  }
}

// The score sun of Home, weekly review step 1 and the first score (build spec 3.1; Morning Garden tokens). Not focusable:
// the card's label describes it. No animation: a changed score is redrawn in place.
export const ScoreRing = ({ size, fill, children, testID }: ScoreRingProps) => {
  const themeColors = useThemeColors()

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}>
        {/* Segments have their own track pieces, so the gaps stay visible. */}
        {fill.kind === 'segments' ? null : (
          <Circle r={ringRadiusFor(size)} fill="none" stroke={themeColors.ringTrack} strokeWidth={scoreRing.stroke} />
        )}
        <Inside fill={fill} size={size} testID={testID} />
      </Svg>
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
