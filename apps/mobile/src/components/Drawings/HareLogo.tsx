import { useTranslation } from 'react-i18next'
import { useWindowDimensions, View } from 'react-native'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { hareLogoLettersTransform, hareLogoPaths, hareLogoSizes, hareLogoViewBox, largeTextFontScale } from '../../consts'
import { useThemeColors } from '../../hooks'

export type HareLogoProps = {
  // `page` stands for the app's name. `header` is Home's small one: decoration, which screen readers skip.
  variant?: 'page' | 'header'
  testID: string
}

const hiddenFromScreenReaders = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const

// The sun with はれ (docs/design/brand/hale/README.md, "The はれ logo"). はれ is only ever this drawing, never typed text.
export const HareLogo = ({ variant = 'page', testID }: HareLogoProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const isHeader = variant === 'header'
  const { width, height } = hareLogoSizes[isHeader ? 'header' : isLarge ? 'pageLarge' : 'page']
  // Android's touch exploration (TalkBack) skips a view with 'none', so only the decoration has it.
  const accessibility = isHeader ? hiddenFromScreenReaders : ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: t('app.name') } as const)
  return (
    <View {...accessibility} pointerEvents={isHeader ? 'none' : 'auto'} testID={testID} style={{ width, height }}>
      <Svg width="100%" height="100%" viewBox={hareLogoViewBox}>
        <Circle cx={26} cy={26} r={13} fill={themeColors.sun} />
        <Path d={hareLogoPaths.rays} fill="none" stroke={themeColors.scoreArc} strokeWidth={3.6} strokeLinecap="round" />
        <G transform={hareLogoLettersTransform} fill={themeColors.text}>
          <Path d={hareLogoPaths.ha} />
          <Path d={hareLogoPaths.re} />
        </G>
      </Svg>
    </View>
  )
}
