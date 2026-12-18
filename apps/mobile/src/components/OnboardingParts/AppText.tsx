import type { ComponentRef, ReactNode, Ref } from 'react'
import { StyleSheet, Text, type AccessibilityRole } from 'react-native'
import { maxFontSizeMultiplier, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

export type AppTextVariant = 'title' | 'question' | 'body' | 'secondary'

export type AppTextProps = {
  children: ReactNode
  variant?: AppTextVariant
  accessibilityRole?: AccessibilityRole
  accessibilityLabel?: string
  // Long press to copy (the cap state's support address, other-screens 3).
  selectable?: boolean
  testID?: string
  // Lets a screen move screen-reader focus to this line (focus detail 5.1: the progress line as the fallback).
  ref?: Ref<ComponentRef<typeof Text>>
}

// Text that scales up to 200% and never truncates (design README 5).
export const AppText = ({ children, variant = 'body', accessibilityRole, accessibilityLabel, selectable, testID, ref }: AppTextProps) => {
  const themeColors = useThemeColors()
  const color = variant === 'secondary' ? themeColors.secondaryText : themeColors.text
  const isHeading = variant === 'title' || variant === 'question'

  return (
    <Text
      ref={ref}
      accessibilityRole={accessibilityRole ?? (isHeading ? 'header' : undefined)}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      selectable={selectable}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[styles[variant], { color }]}
    >
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({
  title: {
    fontSize: typography.screenTitle,
    lineHeight: typography.screenTitle * 1.25,
    fontWeight: '700',
  },
  question: {
    fontSize: typography.sectionTitle,
    lineHeight: typography.sectionTitle * 1.3,
    fontWeight: '600',
  },
  body: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
})
