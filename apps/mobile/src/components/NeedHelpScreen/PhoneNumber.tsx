import { StyleSheet, Text, useWindowDimensions } from 'react-native'
import { lineHeights, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { unbreakable } from '../../needHelp'

export type PhoneNumberProps = {
  number: string
  accessibilityLabel?: string
  testID: string
}

// "0120-783-556" stays on one line inside a card on a 360 wide phone, and on a narrower one with less growth.
const maxScaleFor = (width: number): number => (width < 360 ? 1.15 : 1.35)

// A phone number as text, to read out or copy (looks-2026-12-25, notes.md 37). A broken or cut number is a wrong one,
// so it grows less than other text.
export const PhoneNumber = ({ number, accessibilityLabel, testID }: PhoneNumberProps) => {
  const themeColors = useThemeColors()
  const { width } = useWindowDimensions()
  return (
    <Text selectable maxFontSizeMultiplier={maxScaleFor(width)} accessibilityLabel={accessibilityLabel} testID={testID} style={[styles.number, { color: themeColors.text }]}>
      {unbreakable(number)}
    </Text>
  )
}

const styles = StyleSheet.create({
  number: {
    fontSize: typography.screenTitle,
    lineHeight: lineHeights.screenTitle,
    fontWeight: '600',
  },
})
