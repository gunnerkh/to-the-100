import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyboardAvoidingView, Pressable, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { largeTextFontScale, minTapTarget, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { keepWordsWhole } from '../../japaneseBreaks'
import { FieldScrollView } from '../FieldScrollView'
import { AppText } from '../OnboardingParts'
import { BackButton } from '../TopBar'

export type SnapFrameProps = {
  title: string
  // The agreements, Connect and sign out: the size of a page title. Snap's own steps keep the smaller one.
  hasPageTitle?: boolean
  // For a title whose longest word wouldn't fit at 200%.
  titleMaxScale?: number
  // Close (✕) at the end side, or Back at the start side inside the editor (snap-confirm 3 and 4.4).
  onClose?: () => void
  onBack?: () => void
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
  // The same at every text size.
  scrollsAtEverySize?: boolean
  // ✕ stays at the top while the rest scrolls: closing is the way to answer later (Dr. Fatima, 23 Dec 2026).
  keepsCloseVisible?: boolean
  // A line that appears in the footer after a tap, null while there is none. A footer that scrolls comes fully into view
  // then, so the line is never off the screen.
  footerMessage?: string | null
  // Only the empty space of an earlier line is there (RF-179).
  hasFooterMessageRoom?: boolean
}

// The Snap or say sheet: full height, so 200% text never truncates (snap-confirm 8). Everything scrolls except the
// footer. It ends above the keyboard, as `OnboardingFrame` does (RF-167).
export const SnapFrame = ({ title, hasPageTitle = false, titleMaxScale, onClose, onBack, backTestID, children, footer, testID, titleRef, largeTextStep, scrollsAtEverySize = false, keepsCloseVisible = false, footerMessage = null, hasFooterMessageRoom = false }: SnapFrameProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const scrollsWhole = scrollsAtEverySize || (largeTextStep !== undefined && fontScale >= largeTextFontScale)

  // The buttons are at the end of the scroll, so the step after a tap would otherwise open at its end.
  useEffect(() => {
    if (scrollsWhole) scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [scrollsWhole, largeTextStep])

  const seenFooterMessage = useRef(footerMessage)
  const isMessageHidden = useRef(false)
  const hadMessageRoom = useRef(hasFooterMessageRoom)
  // Called once the line has been laid out: at the content's new size, or a frame later in a room.
  const bringMessageIntoView = () => {
    if (!isMessageHidden.current) return
    isMessageHidden.current = false
    if (scrollsWhole) scrollRef.current?.scrollToEnd({ animated: false })
  }
  const bringMessageIntoViewRef = useRef(bringMessageIntoView)
  bringMessageIntoViewRef.current = bringMessageIntoView
  useEffect(() => {
    const isNew = footerMessage !== null && footerMessage !== seenFooterMessage.current
    // In a space of the same height the content keeps its size, so `onContentSizeChange` may never come.
    const isInRoom = isNew && hadMessageRoom.current
    if (isNew) isMessageHidden.current = true
    seenFooterMessage.current = footerMessage
    hadMessageRoom.current = hasFooterMessageRoom
    if (!isInRoom) return undefined
    const frame = requestAnimationFrame(() => bringMessageIntoViewRef.current())
    return () => cancelAnimationFrame(frame)
  }, [footerMessage, hasFooterMessageRoom])

  const closeButton = onClose ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('snap.close')}
      onPress={onClose}
      testID={`${testID}.close`}
      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name="close" size={28} color={themeColors.accent} />
    </Pressable>
  ) : null
  const isCloseFixed = scrollsWhole && keepsCloseVisible

  const drawnTitle = keepWordsWhole(title)
  const plainTitle = drawnTitle === title ? undefined : title
  const titleRow = (
    <View style={[styles.header, hasPageTitle && styles.pageHeader]}>
      <View ref={titleRef} accessible={titleRef ? true : undefined} accessibilityRole={titleRef ? 'header' : undefined} accessibilityLabel={titleRef ? plainTitle : undefined} style={styles.title}>
        <AppText variant={hasPageTitle ? 'title' : 'question'} maxScale={titleMaxScale} accessibilityLabel={plainTitle} testID={`${testID}.title`}>
          {drawnTitle}
        </AppText>
      </View>
      {isCloseFixed || onBack ? null : closeButton}
    </View>
  )
  // Back has its own row, with ✕ at its end, and the title is under it (looks-2026-12-25, notes.md 20 and 21).
  const header = onBack ? (
    <View>
      <View style={styles.backRow}>
        <BackButton onBack={onBack} testID={backTestID} />
        {closeButton}
      </View>
      {titleRow}
    </View>
  ) : (
    titleRow
  )
  const footerView = footer ? (
    <View style={[styles.footer, { borderColor: themeColors.divider, paddingBottom: Math.max(insets.bottom, spacing.card) }]}>{footer}</View>
  ) : null

  return (
    <KeyboardAvoidingView behavior="padding" testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      {isCloseFixed ? <View style={styles.closeRow}>{closeButton}</View> : null}
      {scrollsWhole ? null : header}
      <FieldScrollView scrollRef={scrollRef} onContentSizeChange={bringMessageIntoView} testID={`${testID}.scroll`}>
        {scrollsWhole ? header : null}
        <View style={styles.content}>{children}</View>
        {scrollsWhole ? footerView : null}
      </FieldScrollView>
      {scrollsWhole ? null : footerView}
    </KeyboardAvoidingView>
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
  // 16 between a page title and what follows (looks-2026-12-25, notes.md 31).
  pageHeader: {
    paddingBottom: spacing.card,
  },
  backRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
  },
  closeRow: {
    alignItems: 'flex-end',
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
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
