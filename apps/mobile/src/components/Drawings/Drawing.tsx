import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg from 'react-native-svg'

export type DrawingProps = {
  // The drawing's own size; it gets smaller with the screen, never larger than `maxWidth`.
  width: number
  height: number
  maxWidth?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
  testID?: string
}

// A picture that only decorates: screen readers skip it, and the text beside it says everything.
export const Drawing = ({ width, height, maxWidth = width, style, children, testID }: DrawingProps) => (
  <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    pointerEvents="none"
    testID={testID}
    style={[styles.drawing, { maxWidth, aspectRatio: width / height }, style]}
  >
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
      {children}
    </Svg>
  </View>
)

const styles = StyleSheet.create({
  drawing: {
    width: '100%',
    alignSelf: 'center',
  },
})
