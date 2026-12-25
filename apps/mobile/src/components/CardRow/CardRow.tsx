import type { ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { useThemeColors } from '../../hooks'

export type CardRowProps = {
  // The row, and under it what belongs to it: a message or a link, with no line between them.
  children: ReactNode
  // No line above the first one.
  isFirst?: boolean
  onLayout?: (event: LayoutChangeEvent) => void
}

// One row's place in a card (looks-2026-12-25, notes.md 32). `DividedCard` draws the same lines for rows that are always
// there; this one is for a row that decides itself whether it shows, so a hidden row leaves no line behind.
export const CardRow = ({ children, isFirst = false, onLayout }: CardRowProps) => {
  const themeColors = useThemeColors()
  return (
    <View onLayout={onLayout} style={isFirst ? null : [styles.divided, { borderColor: themeColors.divider }]}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  divided: {
    borderTopWidth: 1,
  },
})
