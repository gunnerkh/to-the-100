import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text } from 'react-native'
import { lineHeights, maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { splitAtLinkWords } from '../../exportLink'
import { useThemeColors } from '../../hooks'

export type ExportLineProps = {
  // Leaves the delete screen the way Cancel does and lands on Me → Privacy and data, on the Export my data row.
  onPress: () => void
  screen: 'deleteHealth' | 'deleteAccount' | 'signOut'
}

// Literal, so the e2e ID check sees them: the line (the link, what Maestro taps) and the words drawn as the link.
const ids = {
  deleteHealth: { line: 'me.deleteHealth.exportLine', link: 'me.deleteHealth.exportLink', key: 'me.privacy.deleteHealth.exportLine' },
  deleteAccount: { line: 'me.deleteAccount.exportLine', link: 'me.deleteAccount.exportLink', key: 'me.privacy.deleteAccount.exportLine' },
  signOut: { line: 'me.signOut.phoneOnly.exportLine', link: 'me.signOut.phoneOnly.exportLink', key: 'account.signOut.onlyHere.export' },
} as const

// "To keep a copy, export your data first." on step 1 of both deletes (W8) and on the sign-out screen: a link, not a step. It never starts the
// export itself: the person reads the Export row's notice that the file isn't protected once it leaves the app first
// (Dr. Fatima H6). The whole line is one link with a 48 pt target and the full sentence as its label (Hirao, #157:
// our 48 pt rule, no inline-link exception), so a screen reader hears one link. Only `me.privacy.export.linkWords` are
// drawn as the link (underlined, accent colour); if they aren't in the line exactly once, the whole line is.
export const ExportLine = ({ onPress, screen }: ExportLineProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { line: lineTestID, link: linkTestID, key } = ids[screen]
  const line = t(key)
  const parts = splitAtLinkWords(line, t('me.privacy.export.linkWords'))
  const linkStyle = [styles.link, { color: themeColors.accent }]
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={line}
      onPress={onPress}
      testID={lineTestID}
      style={({ pressed }) => [styles.container, { opacity: pressed ? 0.6 : 1 }]}
    >
      {parts ? (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.line, { color: themeColors.text }]}>
          {parts.before}
          <Text style={linkStyle} testID={linkTestID}>
            {parts.linkWords}
          </Text>
          {parts.after}
        </Text>
      ) : (
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={linkStyle} testID={linkTestID}>
          {line}
        </Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: {
    minHeight: minTapTarget,
    justifyContent: 'center',
    paddingVertical: spacing.item / 2,
  },
  line: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
  },
  link: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
})
