import { StyleSheet, Text, View } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

// An item with its own test ID when a flow checks that one line (`me.deleteAccount.healthAppLine`).
export type BulletItem = string | { text: string; testID: string }

export type BulletListProps = {
  items: readonly BulletItem[]
  testID: string
}

const textOf = (item: BulletItem): string => (typeof item === 'string' ? item : item.text)

// Plain bulleted text, not buttons (other-screens, step 1). The bullet is hidden from screen readers.
export const BulletList = ({ items, testID }: BulletListProps) => {
  const themeColors = useThemeColors()
  return (
    <View style={styles.list} testID={testID}>
      {items.map((item) => (
        <View key={textOf(item)} style={styles.item} testID={typeof item === 'string' ? undefined : item.testID}>
          <Text
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.text, { color: themeColors.text }]}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {'•'}
          </Text>
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.text, styles.itemText, { color: themeColors.text }]}>
            {textOf(item)}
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
    lineHeight: lineHeights.body,
  },
  itemText: {
    flex: 1,
  },
})
