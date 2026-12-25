import Ionicons from '@expo/vector-icons/Ionicons'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useThemeColors, type Notice, type SecondQuestionPage } from '../../hooks'
import { FieldScrollView } from '../FieldScrollView'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'

export type ReviewFrameProps = {
  // Hidden on the standalone focus picker, which has no review around it.
  showProgress: boolean
  progress: number
  progressLabel: string
  stepLine: string | null
  stepLineA11yLabel?: string
  stepLineRef?: RefObject<ViewInstance | null>
  scrollRef?: RefObject<ScrollViewInstance | null>
  // Each page starts at its top.
  pageKey?: string
  // Two lists on one page (ideas and areas): each opens at its top. A new `pageKey` would lose what was picked.
  listKey?: string
  secondQuestionPage?: SecondQuestionPage
  hint?: string | null
  isLarge: boolean
  onBack: () => void
  onClose: () => void
  onSkip?: () => void
  footer: { label: string; onPress: () => void; testID: string } | null
  // Long answer lists at large text: "More answers below" until the list is scrolled (section 15).
  answerCount?: number
  saveError: boolean
  saveErrorNotice?: Notice | null
  children: ReactNode
  testID: string
}

// The pushed review screen (section 3): Back · progress bar · Close ✕, the step line with Skip at its end, the
// content, and a sticky footer with the screen's one primary button. It ends above the keyboard, as
// `OnboardingFrame` does (RF-167).
export const ReviewFrame = ({
  showProgress,
  progress,
  progressLabel,
  stepLine,
  stepLineA11yLabel,
  stepLineRef,
  scrollRef,
  pageKey,
  listKey,
  secondQuestionPage,
  hint,
  isLarge,
  onBack,
  onClose,
  onSkip,
  footer,
  answerCount,
  saveError,
  saveErrorNotice,
  children,
  testID,
}: ReviewFrameProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const [contentHeight, setContentHeight] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const [shownPage, setShownPage] = useState(pageKey)
  const [viewHeight, setViewHeight] = useState(0)

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    secondQuestionPage?.onMove()
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - spacing.item) setScrolled(true)
  }
  const overflows = viewHeight > 0 && contentHeight > viewHeight + spacing.item
  const showsMoreBelow = answerCount !== undefined && overflows && !scrolled

  // Each visit counts, also a second one to the same page.
  if (shownPage !== pageKey) {
    setShownPage(pageKey)
    setScrolled(false)
    setContentHeight(0)
  }

  const ownScrollRef = useRef<ScrollViewInstance | null>(null)
  const pageScrollRef = scrollRef ?? ownScrollRef
  const shownList = useRef(listKey)
  useLayoutEffect(() => {
    if (shownList.current === listKey) return
    shownList.current = listKey
    pageScrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [listKey, pageScrollRef])

  return (
    <KeyboardAvoidingView
      behavior="padding"
      testID={testID}
      onTouchStart={secondQuestionPage?.onTouchStart}
      style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}
    >
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={onBack}
          testID="weeklyReview.back"
          hitSlop={spacing.item}
          style={({ pressed }) => [styles.topButton, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="chevron-back" size={26} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          {isLarge ? null : (
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.backLabel, { color: themeColors.accent }]}>
              {t('common.back')}
            </Text>
          )}
        </Pressable>
        <View style={styles.progressSlot}>
          {showProgress ? (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={progressLabel}
              testID="weeklyReview.progress"
              style={[styles.track, { backgroundColor: themeColors.ringTrack }]}
            >
              <View style={[styles.fill, { backgroundColor: themeColors.scoreArc, width: `${Math.round(progress * 100)}%` }]} />
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('weeklyReview.closeA11yLabel')}
          onPress={onClose}
          testID="weeklyReview.close"
          style={({ pressed }) => [styles.topButton, styles.close, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={28} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" />
        </Pressable>
      </View>
      {stepLine !== null || onSkip ? (
        <View style={[styles.stepRow, isLarge && styles.stepRowLarge]}>
          {stepLine !== null ? (
            <View ref={stepLineRef} accessible accessibilityLabel={stepLineA11yLabel ?? stepLine} style={styles.stepLine} testID="weeklyReview.stepLine">
              <AppText variant="secondary">{stepLine}</AppText>
            </View>
          ) : null}
          {onSkip ? <TextLink label={t('common.skip')} onPress={onSkip} testID="weeklyReview.skip" /> : null}
        </View>
      ) : null}
      {hint ? (
        <View style={styles.hint}>
          <AppText variant="secondary" testID="weeklyReview.edit.hint">
            {hint}
          </AppText>
        </View>
      ) : null}
      <FieldScrollView
        key={pageKey}
        scrollRef={pageScrollRef}
        testID="weeklyReview.scroll"
        contentContainerStyle={styles.content}
        onLayout={(event) => {
          setViewHeight(event.nativeEvent.layout.height)
          secondQuestionPage?.onLayout()
        }}
        onContentSizeChange={(_, height) => {
          setContentHeight(height)
          secondQuestionPage?.onMove()
        }}
        onScroll={onScroll}
        scrollEventThrottle={100}
        // Where the scroll stops can fall between two events.
        onScrollEndDrag={onScroll}
        onMomentumScrollEnd={onScroll}
      >
        {children}
      </FieldScrollView>
      {showsMoreBelow ? (
        <View
          accessible
          accessibilityLabel={t('weeklyReview.moreBelow')}
          style={[styles.moreBelow, { borderColor: themeColors.divider }]}
          testID={`${testID}.moreBelow`}
        >
          <AppText variant="secondary">{t('weeklyReview.moreBelow')}</AppText>
        </View>
      ) : null}
      {footer || saveError ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.card, borderColor: themeColors.divider }]}>
          {saveError ? <StatusMessage text={t('weeklyReview.saveError')} notice={saveErrorNotice} testID="weeklyReview.saveError" /> : null}
          {footer ? <PrimaryButton label={footer.label} onPress={footer.onPress} testID={footer.testID} /> : null}
        </View>
      ) : (
        <View style={{ height: insets.bottom + spacing.card }} />
      )}
    </KeyboardAvoidingView>
  )
}

const progressHeight = 6

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.item,
    gap: spacing.item,
  },
  topButton: {
    minHeight: minTapTarget,
    minWidth: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
  },
  close: {
    justifyContent: 'center',
  },
  backLabel: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  progressSlot: {
    flex: 1,
  },
  track: {
    height: progressHeight,
    borderRadius: progressHeight / 2,
    overflow: 'hidden',
  },
  fill: {
    height: progressHeight,
  },
  stepRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.item,
  },
  stepRowLarge: {
    justifyContent: 'flex-end',
  },
  stepLine: {
    flexShrink: 1,
    flexGrow: 1,
  },
  hint: {
    paddingHorizontal: spacing.screenPadding,
  },
  content: {
    padding: spacing.screenPadding,
    gap: spacing.card,
  },
  moreBelow: {
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: spacing.item,
    borderTopWidth: 1,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
    gap: spacing.item,
    borderTopWidth: 1,
  },
})
