import Ionicons from '@expo/vector-icons/Ionicons'
import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { dialogMoreStrip, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'

// Sizes are rounded to the phone's pixels, so less than a point isn't a difference.
const roundingSlack = 1

export type DialogScrollProps = {
  testID: string
  children: ReactNode
}

// What a dialog holds. When it is taller than the room, a strip below it shows that there is more (RF-171, design README 5).
// At the end of the scroll only the arrow goes: the strip stays, so nothing moves under the finger.
export const DialogScroll = ({ testID, children }: DialogScrollProps) => {
  const themeColors = useThemeColors()
  const [contentHeight, setContentHeight] = useState(0)
  // With the strip, so that showing the strip can't change the answer to "does everything fit?".
  const [roomHeight, setRoomHeight] = useState<number | null>(null)
  const [windowHeight, setWindowHeight] = useState(0)
  const [offset, setOffset] = useState(0)
  const hasMore = roomHeight !== null && contentHeight > roomHeight + roundingSlack
  const isAtEnd = offset + windowHeight >= contentHeight - roundingSlack

  return (
    <View style={styles.inside} onLayout={({ nativeEvent }) => setRoomHeight(nativeEvent.layout.height)} testID={`${testID}.inside`}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        alwaysBounceVertical={false}
        onContentSizeChange={(_, height) => setContentHeight(height)}
        onLayout={({ nativeEvent }) => setWindowHeight(nativeEvent.layout.height)}
        onScroll={({ nativeEvent }) => setOffset(nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        testID={`${testID}.scroll`}
      >
        {children}
      </ScrollView>
      {hasMore ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.more, { borderTopColor: themeColors.divider }]}
          testID={`${testID}.more`}
        >
          {isAtEnd ? null : <Ionicons name="arrow-down" size={dialogMoreStrip.arrow} color={themeColors.secondaryText} testID={`${testID}.more.arrow`} />}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  inside: {
    flexShrink: 1,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    gap: spacing.item,
    padding: spacing.card,
  },
  // Doesn't grow with the text: it would take the room that large text needs.
  more: {
    height: dialogMoreStrip.height,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
