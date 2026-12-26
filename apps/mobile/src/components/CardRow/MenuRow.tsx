import type { ComponentProps, Ref } from 'react'
import { StyleSheet, Text, type ViewInstance } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { SmallIcon, type SmallIconProps } from '../SmallIcon'
import { CardRowButton } from './CardRowButton'
import { CardRowLine } from './CardRowLine'

export type MenuRowProps = {
  label: string
  // The label with its line breaks (japaneseBreaks.ts), for drawing only.
  drawnLabel?: string
  // The saved choice, under the label.
  helper?: string
  // Read instead of the label and the line under it.
  accessibilityLabel?: string
  accessibilityHint?: string
  // A link opens a web page.
  role?: 'button' | 'link'
  icon?: SmallIconProps['name']
  onPress: NonNullable<ComponentProps<typeof CardRowButton>['onPress']>
  testID: string
  // Lets a screen move screen-reader focus back to this row.
  ref?: Ref<ViewInstance>
}

// A row that opens a screen, the mail app or a web page.
export const MenuRow = ({ label, drawnLabel, helper, accessibilityLabel, accessibilityHint, role = 'button', icon, onPress, testID, ref }: MenuRowProps) => {
  const themeColors = useThemeColors()
  // A row with `drawnLabel` and `helper` also needs `accessibilityLabel`: without it the helper isn't read.
  return (
    <CardRowButton
      ref={ref}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? (drawnLabel ? label : undefined)}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      testID={testID}
    >
      <CardRowLine
        label={drawnLabel ?? label}
        icon={icon ? <SmallIcon name={icon} size={24} color={themeColors.accent} /> : null}
        end={<SmallIcon name="chevron-forward" size={24} color={themeColors.accent} />}
      />
      {helper ? (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.helper, { color: themeColors.secondaryText }]}>
          {helper}
        </Text>
      ) : null}
    </CardRowButton>
  )
}

const styles = StyleSheet.create({
  helper: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
})
