import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { BackButton } from './BackButton'

export type TopBarProps = {
  onBack: () => void
  testID: string
  // For Maestro only: which page or state is open. Empty, and not an accessibility element. In the bar, so that it adds
  // no gap of its own.
  markerTestID?: string
  // The title, 8 below the bar on every pushed screen (looks-2026-12-25, notes.md 21).
  children?: ReactNode
}

// The top of a pushed screen without the tab bar.
export const TopBar = ({ onBack, testID, markerTestID, children }: TopBarProps) => (
  <View style={styles.top}>
    <View style={styles.bar}>
      <BackButton onBack={onBack} testID={testID} />
      {markerTestID ? <View testID={markerTestID} pointerEvents="none" style={styles.marker} /> : null}
    </View>
    {children}
  </View>
)

const styles = StyleSheet.create({
  top: {
    gap: spacing.item,
  },
  bar: {
    flexDirection: 'row',
  },
  marker: {
    width: 1,
    height: 1,
  },
})
