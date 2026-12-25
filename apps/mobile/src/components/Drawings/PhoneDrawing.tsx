import { Circle, Path, Rect } from 'react-native-svg'
import { drawingColors } from '../../consts'
import { useAppColorScheme, useThemeColors } from '../../hooks'
import { Drawing } from './Drawing'
import { Sprout } from './Sprout'

// The last setup step without a server: the information is on this phone.
export const PhoneDrawing = ({ testID }: { testID?: string }) => {
  const { sun } = useThemeColors()
  const { glow, shelf, phone } = drawingColors[useAppColorScheme()]
  return (
    <Drawing width={320} height={250} testID={testID}>
      <Circle cx={160} cy={122} r={114} fill={glow} />
      <Rect x={28} y={203} width={264} height={13} rx={6.5} fill={shelf} />
      <Rect x={92} y={54} width={88} height={149} rx={17} fill={phone.body} />
      <Rect x={99} y={62} width={74} height={133} rx={11} fill={phone.screen} />
      <Circle cx={136} cy={102} r={19} fill={sun} />
      <Rect x={112} y={136} width={48} height={8} rx={4} fill={phone.line} />
      <Rect x={112} y={152} width={48} height={8} rx={4} fill={phone.line} />
      <Rect x={112} y={168} width={30} height={8} rx={4} fill={phone.line} />
      <Sprout x={228} y={130} scale={1.05} />
      <Path d="M202 162 H254 L247 203 H209 Z" fill={phone.pot} />
      <Rect x={197} y={155} width={62} height={13} rx={6.5} fill={phone.potEdge} />
    </Drawing>
  )
}
