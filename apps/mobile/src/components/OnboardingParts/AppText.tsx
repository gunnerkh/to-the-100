import { useContext, type ComponentRef, type ReactNode, type Ref } from 'react'
import { StyleSheet, Text, type AccessibilityRole } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, typography } from '../../consts'
import { HeadingLimitContext } from '../../headingLimit'
import { useThemeColors } from '../../hooks'

export type AppTextVariant = 'title' | 'question' | 'body' | 'strong' | 'quiet' | 'secondary' | 'small'

// A question heads its part of a page, or the page itself when it is the only one.
export type QuestionVariant = Extract<AppTextVariant, 'title' | 'question'>

export type AppTextProps = {
  children: ReactNode
  variant?: AppTextVariant
  accessibilityRole?: AccessibilityRole
  accessibilityLabel?: string
  // Long press to copy (the cap state's support address, other-screens 3).
  selectable?: boolean
  isCentred?: boolean
  // For a title whose longest word wouldn't fit at 200%.
  maxScale?: number
  testID?: string
  // Lets a screen move screen-reader focus to this line (focus detail 5.1: the progress line as the fallback).
  ref?: Ref<ComponentRef<typeof Text>>
}

// Text that scales up to 200% (a title in a dialog: 160%) and never truncates (design README 5).
export const AppText = ({ children, variant = 'body', accessibilityRole, accessibilityLabel, selectable, isCentred = false, maxScale = maxFontSizeMultiplier, testID, ref }: AppTextProps) => {
  const themeColors = useThemeColors()
  const color = variant === 'secondary' || variant === 'quiet' ? themeColors.secondaryText : themeColors.text
  const isHeading = variant === 'title' || variant === 'question'
  const headingLimit = useContext(HeadingLimitContext)

  return (
    <Text
      ref={ref}
      accessibilityRole={accessibilityRole ?? (isHeading ? 'header' : undefined)}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      selectable={selectable}
      maxFontSizeMultiplier={isHeading ? Math.min(maxScale, headingLimit) : maxScale}
      style={[styles[variant], isCentred && styles.centred, { color }]}
    >
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({
  centred: {
    textAlign: 'center',
  },
  title: {
    fontSize: typography.screenTitle,
    lineHeight: lineHeights.screenTitle,
    fontWeight: '600',
  },
  question: {
    fontSize: typography.sectionTitle,
    lineHeight: lineHeights.sectionTitle,
    fontWeight: '600',
  },
  body: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  // Body text in bold: a row's name, never a heading.
  strong: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  // Body size in the secondary colour: what a row says about its name.
  quiet: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
  // The secondary size in the text colour (Need help).
  small: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
})
