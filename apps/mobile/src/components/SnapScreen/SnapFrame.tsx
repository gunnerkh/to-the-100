import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { largeTextFontScale, minTapTarget, spacing } from '../../consts'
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
  // Set when the title and the footer scroll with the content from 150% text, so they leave room for it on a small
  // phone (other-screens 3). The value names the step on screen: each new one starts at the top.
  largeTextStep?: string
}

// The Snap or say sheet: full height, so 200% text never truncates (snap-confirm 8). Everything scrolls except the
// footer.
export const SnapFrame = ({ title, onClose, onBack, backLabel, backTestID, children, footer, testID, titleRef, largeTextStep }: SnapFrameProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const scrollsWhole = largeTextStep !== undefined && fontScale >= largeTextFontScale

  // The buttons are at the end of the scroll, so the step after a tap would otherwise open at its end.
  useEffect(() => {
    if (scrollsWhole) scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [scrollsWhole, largeTextStep])

  const header = (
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
  )
  const footerView = footer ? (
    <View style={[styles.footer, { borderColor: themeColors.border, paddingBottom: Math.max(insets.bottom, spacing.card) }]}>{footer}</View>
  ) : null

  return (
    <View testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      {scrollsWhole ? null : header}
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" testID={`${testID}.scroll`}>
        {scrollsWhole ? header : null}
        <View style={styles.content}>{children}</View>
        {scrollsWhole ? footerView : null}
      </ScrollView>
      {scrollsWhole ? null : footerView}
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
