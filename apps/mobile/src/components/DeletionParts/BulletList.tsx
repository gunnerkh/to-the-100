import { StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type BulletListProps = {
  items: readonly string[]
  testID: string
}

// Plain bulleted text, not buttons (other-screens, step 1). The bullet is hidden from screen readers.
export const BulletList = ({ items, testID }: BulletListProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.list} testID={testID}>
      {items.map((item) => (
        <View key={item} style={styles.item}>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.text, { color: themeColors.text }]}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {'•'}
          </Text>
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.text, styles.itemText, { color: themeColors.text }]}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.item / 2,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.item,
  },
  text: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
  },
  itemText: {
    flex: 1,
  },
})
