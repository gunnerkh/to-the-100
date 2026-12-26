import Ionicons from '@expo/vector-icons/Ionicons'
import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useReadOnShow, useThemeColors, type Notice } from '../../hooks'
import { SmallIcon } from '../SmallIcon'

export type DisclosureProps = {
  label: string
  children: ReactNode
  testID?: string
}

// A link that opens more text in place ("Why we ask", "Read more"). Expanded state is announced.
export const Disclosure = ({ label, children, testID }: DisclosureProps) => {
  const themeColors = useThemeColors()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen((open) => !open)}
        testID={testID}
        style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.accent }]}>
          {label}
        </Text>
        <SmallIcon name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={themeColors.accent} />
      </Pressable>
      {isOpen ? <View style={[styles.body, { borderColor: themeColors.divider }]}>{children}</View> : null}
    </View>
  )
}

export type StatusMessageProps = {
  text: string
  testID?: string
  // For a message that can be given again while it is on the screen, or that several pages show.
  notice?: Notice | null
  // On iPhone: the screen already says it another way.
  isSilent?: boolean
  // On Android: false for a message that stands with another one, when only that one is read.
  isLive?: boolean
}

// A short state message with an icon and words, read out when it appears: by the live region on Android, by
// `useReadOnShow` on iPhone (RF-186). Never red (design README 1).
export const StatusMessage = ({ text, testID, notice, isSilent, isLive = true }: StatusMessageProps) => {
  const themeColors = useThemeColors()
  useReadOnShow(text, { notice, isSilent })
  return (
    <View accessibilityLiveRegion={isLive ? 'polite' : 'none'} accessibilityRole="alert" testID={testID} style={[styles.status, { backgroundColor: themeColors.surface }]}>
      <Ionicons
        name="information-circle"
        size={24}
        color={themeColors.accent}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.statusText, { color: themeColors.text }]}>
        {text}
      </Text>
    </View>
  )
}

// The space the message takes, so that nothing moves when it goes (RF-179). Not seen and not read.
export const StatusMessageRoom = ({ text }: Pick<StatusMessageProps, 'text'>) => (
  <View style={[styles.status, styles.hidden]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Ionicons name="information-circle" size={24} />
    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={styles.statusText}>
      {text}
    </Text>
  </View>
)

const styles = StyleSheet.create({
  container: {
    gap: spacing.item,
  },
  toggle: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.item,
  },
  label: {
    fontSize: typography.body,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  body: {
    borderStartWidth: 3,
    paddingStart: spacing.card,
    gap: spacing.item,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.item,
    padding: spacing.card,
    borderRadius: radius.card,
  },
  statusText: {
    flex: 1,
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  hidden: {
    opacity: 0,
  },
})
