import type { ComponentProps, Ref } from 'react'
import { StyleSheet, Text, type ViewInstance } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, typography } from '../../consts'
import { useThemeColors } from '../../hooks'
import { SmallIcon, type SmallIconProps } from '../SmallIcon'
import { CardRowButton } from './CardRowButton'
import { CardRowLine } from './CardRowLine'

export type MenuRowProps = {
  label: string
  // The saved choice, under the label.
  helper?: string
  icon?: SmallIconProps['name']
  onPress: NonNullable<ComponentProps<typeof CardRowButton>['onPress']>
  testID: string
  // Lets a screen move screen-reader focus back to this row.
  ref?: Ref<ViewInstance>
}

// A row in Me that opens a screen.
export const MenuRow = ({ label, helper, icon, onPress, testID, ref }: MenuRowProps) => {
  const themeColors = useThemeColors()
  return (
    <CardRowButton ref={ref} accessibilityRole="button" onPress={onPress} testID={testID}>
      <CardRowLine
        label={label}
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
