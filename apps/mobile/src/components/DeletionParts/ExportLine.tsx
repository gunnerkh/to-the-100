import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { splitAtLinkWords } from '../../exportLink'
import { useThemeColors } from '../../hooks'

export type ExportLineProps = {
  // Leaves the delete screen the way Cancel does and lands on Me → Privacy and data, on the Export my data row.
  onPress: () => void
  screen: 'deleteHealth' | 'deleteAccount'
}

// Literal, so the e2e ID check sees them: the whole line, and the link inside it.
const ids = {
  deleteHealth: { line: 'me.deleteHealth.exportLine', link: 'me.deleteHealth.exportLink', key: 'me.privacy.deleteHealth.exportLine' },
  deleteAccount: { line: 'me.deleteAccount.exportLine', link: 'me.deleteAccount.exportLink', key: 'me.privacy.deleteAccount.exportLine' },
} as const

// "To keep a copy, export your data first." on step 1 of both deletes (W8): a link, not a step. It never starts the
// export itself: the person reads the Export row's notice that the file isn't protected once it leaves the app first
// (Dr. Fatima H6). Only `me.privacy.export.linkWords` are the link, inside the sentence, so AZ and JA word order holds;
// if the words aren't in the line exactly once, the whole line is the link (other-screens "Export my data").
// Screen reader: the line reads whole, then the link words are their own element with the link role.
export const ExportLine = ({ onPress, screen }: ExportLineProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { line: lineTestID, link: linkTestID, key } = ids[screen]
  const line = t(key)
  const parts = splitAtLinkWords(line, t('me.privacy.export.linkWords'))
  const linkStyle = [styles.link, { color: themeColors.accent }]

  if (!parts) {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={onPress}
        testID={linkTestID}
        hitSlop={spacing.item}
        style={({ pressed }) => [styles.container, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={linkStyle} testID={lineTestID}>
          {line}
        </Text>
      </Pressable>
    )
  }
  return (
    <View style={styles.container}>
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.line, { color: themeColors.text }]} testID={lineTestID}>
        {parts.before}
        <Text accessibilityRole="link" onPress={onPress} style={linkStyle} testID={linkTestID}>
          {parts.linkWords}
        </Text>
        {parts.after}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    minHeight: minTapTarget,
    justifyContent: 'center',
  },
  line: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
  },
  link: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
})
