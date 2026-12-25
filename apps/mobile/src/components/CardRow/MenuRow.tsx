import type { ComponentProps } from 'react'
import { useThemeColors } from '../../hooks'
import { SmallIcon, type SmallIconProps } from '../SmallIcon'
import { CardRowButton } from './CardRowButton'
import { CardRowLine } from './CardRowLine'

export type MenuRowProps = {
  label: string
  icon?: SmallIconProps['name']
  hasChevron?: boolean
  onPress: NonNullable<ComponentProps<typeof CardRowButton>['onPress']>
  testID: string
}

// A row in Me that opens a screen.
export const MenuRow = ({ label, icon, hasChevron = false, onPress, testID }: MenuRowProps) => {
  const themeColors = useThemeColors()
  return (
    <CardRowButton accessibilityRole="button" onPress={onPress} testID={testID}>
      <CardRowLine
        label={label}
        icon={icon ? <SmallIcon name={icon} size={24} color={themeColors.accent} /> : null}
        end={hasChevron ? <SmallIcon name="chevron-forward" size={24} color={themeColors.accent} /> : null}
      />
    </CardRowButton>
  )
}
