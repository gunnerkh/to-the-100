import { Circle, G, Path, Rect } from 'react-native-svg'
import { cloudColor, colors, gardenColors, moonColor, radius, starColor, type GardenColors } from '../../consts'
import { useAppColorScheme } from '../../hooks'
import { Drawing } from './Drawing'

const flowers = [
  { x: 246, y: 156 },
  { x: 268, y: 162 },
  { x: 296, y: 154 },
  { x: 322, y: 161 },
  { x: 42, y: 158 },
  { x: 70, y: 164 },
] as const

const stars = [
  { x: 196, y: 30, r: 2 },
  { x: 318, y: 28, r: 2 },
  { x: 334, y: 66, r: 1.6 },
  { x: 132, y: 22, r: 1.6 },
  { x: 44, y: 34, r: 2 },
  { x: 218, y: 72, r: 1.6 },
] as const

const MorningSky = () => (
  <>
    <Circle cx={262} cy={46} r={27} fill={colors.light.sun} testID="drawing.garden.sun" />
    <G fill={cloudColor}>
      <Rect x={128} y={36} width={66} height={17} rx={8.5} />
      <Circle cx={153} cy={36} r={13} />
      <Circle cx={170} cy={38} r={9} />
      <Rect x={306} y={72} width={40} height={12} rx={6} />
      <Circle cx={324} cy={72} r={9} />
    </G>
  </>
)

const EveningSky = () => (
  <>
    <Path transform="translate(220 4) scale(1.5)" d="M34 13 A16 16 0 1 0 43 34 A13 13 0 0 1 34 13 Z" fill={moonColor} testID="drawing.garden.moon" />
    {stars.map(({ x, y, r }) => (
      <Circle key={x} cx={x} cy={y} r={r} fill={starColor} />
    ))}
  </>
)

type TreeProps = { place: string; tree: GardenColors }

const Tree = ({ place, tree }: TreeProps) => (
  <G transform={place}>
    <Rect x={-3.5} y={-4} width={7} height={30} rx={3} fill={tree.trunk} />
    <Circle cx={0} cy={-18} r={20} fill={tree.leaves} />
    <Circle cx={-13} cy={-7} r={12} fill={tree.leaves} />
    <Circle cx={13} cy={-7} r={13} fill={tree.leaves} />
  </G>
)

// Welcome: a small house in a garden. Morning with a high sun in light; in dark an evening with a high moon, no sun.
export const GardenDrawing = ({ testID }: { testID?: string }) => {
  const scheme = useAppColorScheme()
  const garden = gardenColors[scheme]
  const windowFrame = scheme === 'dark' ? { stroke: garden.door, strokeWidth: 2 } : {}
  return (
    <Drawing width={358} height={176} maxWidth={440} style={{ borderRadius: radius.card, overflow: 'hidden' }} testID={testID}>
      <Rect width={358} height={176} fill={garden.sky} />
      {scheme === 'dark' ? <EveningSky /> : <MorningSky />}
      <Path d="M0 112 C58 82 128 90 192 110 C246 126 304 104 358 98 V176 H0 Z" fill={garden.backHill} />
      <Path d="M52 122 V84 H112 V122 Z" fill={garden.wall} />
      <Path d="M43 87 L82 54 L121 87 Z" fill={garden.roof} stroke={garden.roof} strokeWidth={6} strokeLinejoin="round" />
      <Rect x={99} y={56} width={9} height={18} rx={2} fill={garden.chimney} />
      <Path d="M75 122 V104 a8 8 0 0 1 16 0 V122 Z" fill={garden.door} />
      <Rect x={58} y={94} width={12} height={12} rx={3} fill={garden.window} {...windowFrame} />
      <Rect x={96} y={94} width={12} height={12} rx={3} fill={garden.window} {...windowFrame} />
      <Tree place="translate(150 106)" tree={garden} />
      <Tree place="translate(28 104) scale(0.8)" tree={garden} />
      <Path d="M0 138 C68 112 140 122 214 140 C268 152 318 140 358 130 V176 H0 Z" fill={garden.frontHill} />
      <Path d="M75 121 H91 C94 132 130 134 164 143 C200 153 206 166 200 176 H138 C150 164 142 155 124 149 C96 141 76 136 75 121 Z" fill={garden.path} />
      {flowers.map(({ x, y }) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={5} fill={garden.petals} />
          <Circle cx={x} cy={y} r={2} fill={garden.flowerCentre} />
        </G>
      ))}
    </Drawing>
  )
}
