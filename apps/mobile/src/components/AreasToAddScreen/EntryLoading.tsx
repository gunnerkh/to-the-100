import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useThemeColors } from '../../hooks'

export const EntryLoading = () => {
  const themeColors = useThemeColors()
  return (
    <View testID="area.add.loading" style={[styles.loading, { backgroundColor: themeColors.background }]}>
      <ActivityIndicator color={themeColors.accent} />
    </View>
  )
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
})
