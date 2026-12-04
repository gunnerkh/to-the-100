import Ionicons from '@expo/vector-icons/Ionicons'
import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { minTapTarget, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText } from '../OnboardingParts'

export type SnapFrameProps = {
  title: string
  // Close (✕) at the end side, or a back arrow at the start side inside the editor (snap-confirm 3 and 4.4).
  onClose?: () => void
  onBack?: () => void
  backLabel?: string
  // Literal, so the e2e ID check sees every back button by name.
  backTestID?: string
  children: ReactNode
  // Sticky footer: the one primary button and its secondary (snap-confirm 3, item 7).
  footer?: ReactNode
  testID: string
  // Set to move screen-reader focus to the title when the state changes (with `useAnnounceOnShow`).
  titleRef?: RefObject<ViewInstance | null>
}

// The Snap or say sheet: full height, so 200% text never truncates (snap-confirm 8). Everything scrolls except the
// footer.
export const SnapFrame = ({ title, onClose, onBack, backLabel, backTestID, children, footer, testID, titleRef }: SnapFrameProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()

  return (
    <View testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel ?? t('common.back')}
            onPress={onBack}
            testID={backTestID}
            style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="arrow-back" size={26} color={themeColors.accent} />
          </Pressable>
        ) : null}
        <View ref={titleRef} accessible={titleRef ? true : undefined} accessibilityRole={titleRef ? 'header' : undefined} style={styles.title}>
          <AppText variant="question" testID={`${testID}.title`}>
            {title}
          </AppText>
        </View>
        {onClose ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('snap.close')}
            onPress={onClose}
            testID={`${testID}.close`}
            style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="close" size={28} color={themeColors.accent} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { borderColor: themeColors.border, paddingBottom: Math.max(insets.bottom, spacing.card) }]}>{footer}</View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: spacing.item,
  },
  title: {
    flex: 1,
  },
  iconButton: {
    width: minTapTarget,
    height: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: spacing.section,
    gap: spacing.card,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    gap: spacing.item,
  },
})
