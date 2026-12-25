import { Circle, Ellipse, Path, Rect } from 'react-native-svg'
import { drawingColors } from '../../consts'
import { useAppColorScheme, useThemeColors } from '../../hooks'
import { Drawing } from './Drawing'
import { Sprout } from './Sprout'

// A finished check-in: a cup of tea beside a plant. TODO(Sulaman): used by the finished check-in screen (look, part 3).
export const TeaDrawing = ({ testID }: { testID?: string }) => {
  const { sun } = useThemeColors()
  const { glow, shelf, tea } = drawingColors[useAppColorScheme()]
  return (
    <Drawing width={320} height={260} testID={testID}>
      <Circle cx={160} cy={126} r={118} fill={glow} />
      <Circle cx={222} cy={66} r={25} fill={sun} />
      <Path d="M112 98 C102 85 121 77 111 62" fill="none" stroke={tea.steam} strokeWidth={7} strokeLinecap="round" />
      <Path d="M137 98 C127 85 146 77 136 62" fill="none" stroke={tea.steam} strokeWidth={7} strokeLinecap="round" />
      <Rect x={28} y={205} width={264} height={13} rx={6.5} fill={shelf} />
      <Path d="M163 134 C196 128 195 174 154 172" fill="none" stroke={tea.cup} strokeWidth={11} strokeLinecap="round" />
      <Path d="M78 116 H170 C170 164 154 194 124 194 C94 194 78 164 78 116 Z" fill={tea.cup} />
      <Ellipse cx={124} cy={117} rx={46} ry={8} fill={tea.tea} />
      <Circle cx={124} cy={153} r={13} fill={tea.dot} />
      <Rect x={70} y={194} width={108} height={11} rx={5.5} fill={tea.saucer} />
      <Sprout x={228} y={132} scale={1.05} />
      <Path d="M202 164 H254 L247 205 H209 Z" fill={tea.pot} />
      <Rect x={197} y={157} width={62} height={13} rx={6.5} fill={tea.potEdge} />
    </Drawing>
  )
}
