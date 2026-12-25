import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { useIconSize } from '../../hooks'

export type SmallIconProps = Pick<ComponentProps<typeof Ionicons>, 'name' | 'color' | 'style' | 'testID'> & {
  // At 100% text.
  size: number
}

// A chevron, tick or share icon beside text. Decorative: a screen reader skips it.
export const SmallIcon = ({ size, ...iconProps }: SmallIconProps) => (
  <Ionicons {...iconProps} size={useIconSize(size)} accessibilityElementsHidden importantForAccessibility="no" />
)
