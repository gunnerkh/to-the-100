import Ionicons from '@expo/vector-icons/Ionicons'
import type { PillarId } from '@tothe100/core-scoring'
import { StyleSheet, View } from 'react-native'
import { useThemeColors } from '../../hooks'
import { areaIcons } from '../HomeScreen'

// Home's icon for the area in a round circle beside its name, the same circle for every area and never a level colour
// (looks-2026-12-25, notes.md 18). Decoration: screen readers skip it.
export const AreaPicture = ({ pillar }: { pillar: PillarId }) => {
  const themeColors = useThemeColors()
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="area.detail.picture"
      style={[styles.circle, { backgroundColor: themeColors.areaCircle }]}
    >
      <Ionicons name={areaIcons[pillar]} size={iconSize} color={themeColors.text} testID="area.detail.picture.icon" />
    </View>
  )
}

const circleSize = 56
const iconSize = 28

const styles = StyleSheet.create({
  circle: {
    width: circleSize,
    height: circleSize,
    borderRadius: circleSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
