import { G, Path } from 'react-native-svg'
import { drawingColors } from '../../consts'
import { useAppColorScheme } from '../../hooks'

export type SproutProps = { x: number; y: number; scale: number }

// The young plant, around its own middle: in the score ring before the first score, and in the pots.
export const Sprout = ({ x, y, scale }: SproutProps) => {
  const { sprout } = drawingColors[useAppColorScheme()]
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M0 34 C-1 18 0 6 1 -6" fill="none" stroke={sprout.stem} strokeWidth={5} strokeLinecap="round" />
      <Path d="M0 8 C-26 10 -34 -8 -34 -20 C-14 -22 0 -12 0 8 Z" fill={sprout.leaf} />
      <Path d="M1 -4 C2 -26 18 -36 34 -36 C36 -16 24 -3 1 -4 Z" fill={sprout.lightLeaf} />
    </G>
  )
}
