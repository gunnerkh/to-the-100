import { useEffect, type ReactNode, type RefObject } from 'react'
import { BackHandler, KeyboardAvoidingView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { FieldScrollView } from '../FieldScrollView'
import { doesFooterScroll } from '../OnboardingParts'
import { BackButton } from '../TopBar'

export type EntryFrameProps = {
  // `area.add.<question>`.
  testID: string
  backTestID?: string
  onBack: () => void
  children: ReactNode
  // The primary button and the line above it.
  footer?: ReactNode
  // The height of the footer while it stays at the bottom, the phone's own bar included.
  onFooterHeight?: (height: number) => void
  scrollRef?: RefObject<ScrollViewInstance | null>
}

// One question with Back. The footer stays at the bottom, above the keyboard; from 150% text it scrolls with the rest.
export const EntryFrame = ({ testID, backTestID = 'area.add.back', onBack, children, footer, onFooterHeight, scrollRef }: EntryFrameProps) => {
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const isFooterPinned = !doesFooterScroll(useWindowDimensions().fontScale)
  const bottom = insets.bottom + spacing.card

  // Android's own Back does the same as the button.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack()
      return true
    })
    return () => subscription.remove()
  }, [onBack])

  const footerView = footer ? (
    <View
      onLayout={isFooterPinned && onFooterHeight ? (event) => onFooterHeight(event.nativeEvent.layout.height) : undefined}
      testID={`${testID}.footer`}
      style={[styles.footer, { paddingBottom: bottom, borderColor: themeColors.divider, backgroundColor: themeColors.background }]}
    >
      {footer}
    </View>
  ) : null

  return (
    <KeyboardAvoidingView behavior="padding" testID={testID} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <BackButton onBack={onBack} testID={backTestID} />
      </View>
      <FieldScrollView scrollRef={scrollRef} testID={`${testID}.scroll`} contentContainerStyle={footerView ? undefined : { paddingBottom: bottom }}>
        <View style={styles.content}>{children}</View>
        {isFooterPinned ? null : footerView}
      </FieldScrollView>
      {isFooterPinned ? footerView : null}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.screenPadding,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    paddingBottom: spacing.section,
    gap: spacing.card,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    gap: spacing.item,
    borderTopWidth: 1,
  },
})
