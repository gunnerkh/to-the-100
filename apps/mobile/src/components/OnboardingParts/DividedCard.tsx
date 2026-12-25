import { Children, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'

export type DividedCardProps = { children: ReactNode; testID?: string }

// Rows in one card with a thin line between them, none above the first or below the last (looks-2026-12-25, screens-1 5
// and 6). Each child is a row; empty ones are left out.
export const DividedCard = ({ children, testID }: DividedCardProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID={testID}>
      {Children.toArray(children).map((row, index) => (
        <View key={index} style={index > 0 && [styles.divided, { borderColor: themeColors.divider }]}>
          {row}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    paddingHorizontal: spacing.card,
    paddingVertical: 4,
  },
  divided: {
    borderTopWidth: 1,
  },
})
