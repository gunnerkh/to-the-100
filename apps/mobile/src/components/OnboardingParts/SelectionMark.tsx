import Ionicons from '@expo/vector-icons/Ionicons'
import { StyleSheet, View } from 'react-native'
import { useIconSize, useThemeColors } from '../../hooks'

// "radio": pick one; "checkbox": pick several; "tickOnly": an empty slot until picked (the row of five faces).
export type SelectionMarkKind = 'radio' | 'checkbox' | 'tickOnly'

export type SelectionMarkProps = {
  kind: SelectionMarkKind
  isSelected: boolean
  // At 100% text.
  size?: number
  // `<testID>.mark` on the slot.
  testID?: string
}

type IconName = keyof typeof Ionicons.glyphMap

const icons: Record<SelectionMarkKind, { off: IconName | null; on: IconName }> = {
  radio: { off: 'radio-button-off', on: 'checkmark-circle' },
  checkbox: { off: 'square-outline', on: 'checkbox' },
  tickOnly: { off: null, on: 'checkmark-circle' },
}

// The picked or unpicked mark, in a slot of the same size in both states, so picking never changes an answer's size
// (MF-16, Halimat). Hidden from screen readers: the button's own selected or checked state says it.
export const SelectionMark = ({ kind, isSelected, size: drawnSize = 22, testID }: SelectionMarkProps) => {
  const themeColors = useThemeColors()
  const size = useIconSize(drawnSize)
  const name = isSelected ? icons[kind].on : icons[kind].off
  return (
    <View
      style={[styles.slot, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID ? `${testID}.mark` : undefined}
    >
      {name ? <Ionicons name={name} size={size} color={themeColors.accent} testID={testID ? `${testID}.mark.${name}` : undefined} /> : null}
    </View>
  )
}

export const selectionBorderWidths = { selected: 3, unselected: 1 } as const

// The border thickens when picked; the padding gives the difference back, so border plus padding (the outer size)
// is the same in both states (MF-16).
export const selectionFrame = (isSelected: boolean, padding: { horizontal: number; vertical: number }) => {
  const borderWidth = isSelected ? selectionBorderWidths.selected : selectionBorderWidths.unselected
  const inset = borderWidth - selectionBorderWidths.unselected
  return { borderWidth, paddingHorizontal: padding.horizontal - inset, paddingVertical: padding.vertical - inset }
}

const styles = StyleSheet.create({
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
