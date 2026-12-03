import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ActivityIndicator, findNodeHandle, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type ViewInstance } from 'react-native'
import type { ExportMyData, ExportPhase } from '../../exportFlow'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useReducedMotion, useThemeColors } from '../../hooks'
import { TextLink } from '../OnboardingParts'

export type ExportRowProps = {
  exportMyData: ExportMyData
  // Changes when Me comes back into view: a failure line from before is gone then (helper 1 is back).
  reloadKey: number
  // Above 0 and changed: the delete screens' export link brought the person here. The row is scrolled into view
  // (`onScrollTo`, its top within the section) and gets screen-reader focus. It never starts the export (H6).
  focusRequest: number
  onScrollTo: (yInSection: number) => void
}

// Me → Privacy and data → "Export my data" (PD4; other-screens "Export my data"). One row, no screen of its own: a tap
// goes straight to app lock (if on), "Preparing your file…", then the phone's share sheet. The "not protected" notice
// is always on the row, read before the file exists (PD4, Dr. Fatima R1/R3). No toast after the sheet: the app can't
// tell whether the file was shared. A failure says so in plain words, no red, and "Try again" runs it all again.
export const ExportRow = ({ exportMyData, reloadKey, focusRequest, onScrollTo }: ExportRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isReducedMotion = useReducedMotion()
  const [phase, setPhase] = useState<ExportPhase>({ kind: 'idle' })
  const [failureCount, setFailureCount] = useState(0)
  const rowRef = useRef<ViewInstance>(null)
  const rowTop = useRef<number | null>(null)
  const isFocusPending = useRef(false)

  const start = () => {
    void exportMyData((next) => {
      setPhase(next)
      if (next.kind === 'failed') setFailureCount((count) => count + 1)
    })
  }

  // Leaving Me and coming back: helper 1 again.
  useEffect(() => {
    setPhase((current) => (current.kind === 'failed' ? { kind: 'idle' } : current))
  }, [reloadKey])

  const isPreparing = phase.kind === 'preparing'
  const isFailed = phase.kind === 'failed'
  const preparingText = t('me.privacy.export.preparing')
  const failedText = t('me.privacy.export.failed')
  const rowTitle = t('me.privacy.export.row')
  const noticeText = t('me.privacy.export.notProtected')
  // After a failure the line is heard first, then the row and the notice (Hirao, #157). Otherwise the default label:
  // the row's texts in reading order (title, helper or status, notice).
  const failedLabel = isFailed ? [failedText, rowTitle, noticeText].join('\n') : undefined

  // "Preparing your file…" is announced once, politely; focus stays where it is.
  useEffect(() => {
    if (isPreparing) AccessibilityInfo.announceForAccessibility(preparingText)
  }, [isPreparing, preparingText])

  // A failure moves focus to the row, whose label now starts with the failure line; iOS also says it (Android reads
  // the focused row).
  useEffect(() => {
    if (failureCount === 0) return
    const node = rowRef.current ? findNodeHandle(rowRef.current) : null
    if (node) AccessibilityInfo.setAccessibilityFocus(node)
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(failedText)
  }, [failureCount, failedText])

  const focusRow = () => {
    if (rowTop.current === null) return
    isFocusPending.current = false
    onScrollTo(rowTop.current)
    const node = rowRef.current ? findNodeHandle(rowRef.current) : null
    if (node) AccessibilityInfo.setAccessibilityFocus(node)
  }

  useEffect(() => {
    if (focusRequest === 0) return
    isFocusPending.current = true
    focusRow()
    // Only a new request moves focus; focusRow reads refs and the latest onScrollTo.
  }, [focusRequest])

  const onLayout = (event: LayoutChangeEvent) => {
    rowTop.current = event.nativeEvent.layout.y
    if (isFocusPending.current) focusRow()
  }

  const secondaryStyle = [styles.secondary, { color: themeColors.secondaryText }]
  return (
    <View onLayout={onLayout} style={styles.container}>
      <Pressable
        ref={rowRef}
        accessibilityRole="button"
        accessibilityLabel={failedLabel}
        // Busy, and a second tap does nothing, but not greyed out (other-screens "Export my data", step 2).
        accessibilityState={{ busy: isPreparing, disabled: isPreparing }}
        disabled={isPreparing}
        onPress={start}
        testID="me.privacy.export"
        style={({ pressed }) => [styles.row, { borderColor: themeColors.border, opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.rowTop}>
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowLabel, { color: themeColors.text }]}>
            {rowTitle}
          </Text>
          <Ionicons name="share-outline" size={22} color={themeColors.secondaryText} accessibilityElementsHidden importantForAccessibility="no" />
        </View>
        {isPreparing ? (
          <View style={styles.status}>
            {isReducedMotion ? (
              <Ionicons name="hourglass-outline" size={18} color={themeColors.secondaryText} accessibilityElementsHidden importantForAccessibility="no" />
            ) : (
              <ActivityIndicator size="small" color={themeColors.secondaryText} accessibilityElementsHidden importantForAccessibility="no" />
            )}
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[secondaryStyle, styles.statusText]} testID="me.privacy.export.preparingLine">
              {preparingText}
            </Text>
          </View>
        ) : isFailed ? (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.secondary, { color: themeColors.text }]} testID="me.privacy.export.failedLine">
            {failedText}
          </Text>
        ) : (
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={secondaryStyle} testID="me.privacy.export.helperLine">
            {t('me.privacy.export.helper')}
          </Text>
        )}
        {/* PD4: always shown, in every state, before the person taps. Part of the row's label. */}
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={secondaryStyle} testID="me.privacy.export.notice">
          {noticeText}
        </Text>
      </Pressable>
      {isFailed ? <TextLink label={t('common.tryAgain')} onPress={start} testID="me.privacy.export.tryAgain" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.item / 2,
  },
  row: {
    minHeight: minTapTarget,
    gap: spacing.item / 2,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  rowTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.item,
  },
  rowLabel: {
    flex: 1,
    minWidth: 160,
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item / 2,
  },
  statusText: {
    flexShrink: 1,
  },
  secondary: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
})
