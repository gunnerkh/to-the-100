import { View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { drawingColors } from '../../consts'
import { useAppColorScheme, useThemeColors } from '../../hooks'

export type FaceValue = 1 | 2 | 3 | 4 | 5

export type FaceProps = { value: FaceValue; size: number; testID?: string }

const mouths: Record<Exclude<FaceValue, 5>, string> = {
  1: 'M16 31 Q22 27 28 31',
  2: 'M16 30 Q22 27.5 28 30',
  3: 'M16 29 H28',
  4: 'M14.5 27 Q22 34 29.5 27',
}
// The lowest face rests its eyes, so that it isn't taken for the second one at a glance (looks notes, 11).
const restingEyes = 'M11.5 19 Q15 22.5 18.5 19 M25.5 19 Q29 22.5 32.5 19'
const openSmile = 'M13 26 H31 C30 35 14 35 13 26 Z'

// One of the five answer faces, 1 lowest. Hidden from screen readers: the answer's word is read.
export const Face = ({ value, size, testID }: FaceProps) => {
  const ink = useThemeColors().onSun
  const { face } = drawingColors[useAppColorScheme()]
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" testID={testID} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 44 44">
        <Circle cx={22} cy={22} r={20} fill={face} />
        {value === 1 ? (
          <Path testID="drawing.face.restingEyes" d={restingEyes} fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
        ) : (
          <>
            <Circle cx={15} cy={19} r={2.4} fill={ink} />
            <Circle cx={29} cy={19} r={2.4} fill={ink} />
          </>
        )}
        {value === 5 ? (
          <Path d={openSmile} fill={ink} stroke={ink} strokeWidth={1.5} strokeLinejoin="round" />
        ) : (
          <Path d={mouths[value]} fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
        )}
      </Svg>
    </View>
  )
}
