import type { ReactNode, Ref } from 'react'
import { ScrollView, StyleSheet, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { BackButton } from '../TopBar'

export type WhenScrollProps = {
  children: ReactNode
  // The calendar's pages have Back, and less room at the sides: seven days of 48 pt just fit on a 360 pt phone.
  onBack?: () => void
  onLayout?: (event: LayoutChangeEvent) => void
  ref?: Ref<ScrollViewInstance>
}

/** One page of the date window. It scrolls when it is taller than the screen. */
export const WhenScroll = ({ children, onBack, onLayout, ref }: WhenScrollProps) => {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      ref={ref}
      onLayout={onLayout}
      style={styles.scroll}
      alwaysBounceVertical={false}
      contentContainerStyle={[onBack ? styles.calendar : styles.choices, { paddingBottom: insets.bottom + spacing.card }]}
      testID="healthNumbers.when.scroll"
    >
      {onBack ? <BackButton onBack={onBack} testID="healthNumbers.when.calendar.back" /> : null}
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  choices: {
    gap: spacing.card,
    padding: spacing.card,
  },
  calendar: {
    paddingTop: spacing.item,
    paddingHorizontal: spacing.cardGap,
  },
})
