import type { ReactNode, Ref } from 'react'
import { Pressable, StyleSheet, type PressableProps, type ViewInstance } from 'react-native'
import { spacing } from '../../consts'

export type CardRowButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode
  ref?: Ref<ViewInstance>
}

// The part of a card row that is tapped: at least 56 high; the card has the 16 at the sides.
export const CardRowButton = ({ children, ref, ...pressableProps }: CardRowButtonProps) => (
  <Pressable {...pressableProps} ref={ref} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
    {children}
  </Pressable>
)

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    justifyContent: 'center',
    gap: spacing.item / 2,
    paddingVertical: spacing.item,
  },
})
