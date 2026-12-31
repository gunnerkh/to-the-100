import type { ComponentRef, Ref } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, primaryButtonHeight, radius, spacing, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type ButtonProps = {
  label: string
  onPress: () => void
  accessibilityHint?: string
  // Spoken instead of the label when the label alone is unclear ("Clear mood answer").
  accessibilityLabel?: string
  testID?: string
  // While something the button started, or one next to it, is running (other-screens 3, "While someone signs in"): same
  // place and size, in quiet colours, no taps. Never faded: in dark that left the label at 2.4:1 (tokens.md).
  isBusy?: boolean
}

export const busyState = { disabled: true, busy: true }

export type PrimaryButtonProps = ButtonProps & {
  // Quiet colours and read as "dimmed"; the screen says why next to it (health-numbers 4.3: the reason line under "Next").
  disabled?: boolean
  // Lets a screen move screen-reader focus to this button (focus detail 5.1: after Undo, focus is on "Done today").
  ref?: Ref<ComponentRef<typeof Pressable>>
}

// The one filled button per screen (design README 1 and 3): full width, 56 pt tall.
export const PrimaryButton = ({ label, onPress, accessibilityHint, accessibilityLabel, disabled = false, isBusy = false, testID, ref }: PrimaryButtonProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={isBusy ? busyState : disabled ? { disabled: true } : undefined}
      disabled={disabled || isBusy}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        styles.primary,
        disabled || isBusy
          ? { backgroundColor: themeColors.surface, borderColor: themeColors.border }
          : { backgroundColor: themeColors.accent, borderColor: themeColors.accent, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: disabled || isBusy ? themeColors.secondaryText : themeColors.onAccent }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export type SecondaryButtonProps = ButtonProps & {
  // Lets a screen move screen-reader focus back to this button.
  ref?: Ref<ComponentRef<typeof Pressable>>
}

// Outline style, same height as the primary button.
export const SecondaryButton = ({ label, onPress, accessibilityHint, accessibilityLabel, isBusy = false, testID, ref }: SecondaryButtonProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={isBusy ? busyState : undefined}
      disabled={isBusy}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        styles.primary,
        isBusy
          ? { backgroundColor: themeColors.surface, borderColor: themeColors.border }
          : { backgroundColor: themeColors.card, borderColor: themeColors.accent, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: isBusy ? themeColors.secondaryText : themeColors.accent }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export type TextLinkProps = ButtonProps & {
  role?: 'button' | 'link'
  // In line with the text above it. The tap area still reaches `hitSlop` past the words.
  isFlush?: boolean
  // The words end at the end of the tap area: a short word ("Clear") is narrower than 48 pt.
  isEndAligned?: boolean
  // Space above and below the words, inside the tap area: at large text the words fill the 48 pt.
  isRoomy?: boolean
  // Lets a screen move screen-reader focus back to this link.
  ref?: Ref<ComponentRef<typeof Pressable>>
}

// Text-only action with a 48 pt target ("I already have an account", "Choose later", Back, Skip).
export const TextLink = ({ label, onPress, accessibilityHint, accessibilityLabel, role = 'button', isFlush = false, isEndAligned = false, isRoomy = false, isBusy = false, testID, ref }: TextLinkProps) => {
  const themeColors = useThemeColors()
  return (
    <Pressable
      ref={ref}
      accessibilityRole={role}
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={isBusy ? busyState : undefined}
      disabled={isBusy}
      onPress={onPress}
      testID={testID}
      hitSlop={spacing.item}
      style={({ pressed }) => [styles.link, isFlush && styles.linkFlush, isEndAligned && styles.linkEnd, isRoomy && styles.linkRoomy, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.linkLabel, { color: isBusy ? themeColors.secondaryText : themeColors.accent }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export type TextLinkRoomProps = { label: string; isFlush?: boolean; isEndAligned?: boolean; testID?: string }

// The space a TextLink takes, with nothing to press or focus: same box and label styles, so the two cannot drift. Used
// to keep room for a link that may appear (Home's score card, "See why"); the caller hides it.
export const TextLinkRoom = ({ label, isFlush = false, isEndAligned = false, testID }: TextLinkRoomProps) => (
  <View style={[styles.link, isFlush && styles.linkFlush, isEndAligned && styles.linkEnd]} testID={testID}>
    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={styles.linkLabel}>
      {label}
    </Text>
  </View>
)

const styles = StyleSheet.create({
  button: {
    minHeight: minTapTarget,
    borderRadius: radius.button,
    borderWidth: 2,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  primary: {
    minHeight: primaryButtonHeight,
  },
  label: {
    fontSize: typography.body,
    fontWeight: '600',
    textAlign: 'center',
  },
  link: {
    minHeight: minTapTarget,
    minWidth: minTapTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.item,
  },
  linkFlush: {
    paddingHorizontal: 0,
  },
  linkRoomy: {
    paddingVertical: spacing.item,
  },
  linkEnd: {
    alignItems: 'flex-end',
  },
  linkLabel: {
    fontSize: typography.body,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
})
