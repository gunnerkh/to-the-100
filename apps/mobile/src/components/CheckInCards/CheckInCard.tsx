import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type ViewInstance } from 'react-native'
import { largeTextFontScale, radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, TextLink, TextLinkRoom } from '../OnboardingParts'

export type CheckInCardProps = {
  title: string
  // Secondary line above the title ("Yesterday · Saturday 28 November"). Read first by the screen reader.
  eyebrow?: string
  // `checkIn.<card>` (docs/qa/e2e.md 3). Clear is `<testID>.clear`.
  testID: string
  // Short name for the Clear label: "Clear mood answer".
  cardName: string
  isAnswered: boolean
  onClear: () => void
  // Extra link under the title ("Need help?" on the mood card).
  headerAction?: ReactNode
  children: ReactNode
  onLayout?: (event: LayoutChangeEvent) => void
  headerRef?: RefObject<ViewInstance | null>
}

// One topic per card, 16 pt padding, 28 pt corners (design README 3). "Clear" shows once the card has an answer and
// is the one visible way back to "not answered". It stands at the end of the title row, which
// keeps its room from the start, so the answers never move when it appears (looks-2026-12-25, notes.md 14). From 150%
// text it stands under the title. Links under the title start where the title starts, with
// no gap above them: their 48 pt tap area is already room enough.
export const CheckInCard = ({
  title,
  eyebrow,
  testID,
  cardName,
  isAnswered,
  onClear,
  headerAction,
  children,
  onLayout,
  headerRef,
}: CheckInCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  const heading = (
    <View ref={headerRef} accessible accessibilityRole="header" style={[styles.heading, isLarge ? null : styles.headingBesideClear]}>
      {eyebrow ? <AppText variant="secondary">{eyebrow}</AppText> : null}
      <AppText variant="question">{title}</AppText>
    </View>
  )
  const clear = isAnswered ? (
    <TextLink
      label={t('common.clear')}
      accessibilityLabel={t('checkIn.clearA11yLabel', { card: cardName })}
      onPress={onClear}
      isFlush
      // At the card's right edge, where "Change" ends. From 150% it can stand under the title, at its start.
      isEndAligned={!isLarge}
      testID={`${testID}.clear`}
    />
  ) : null

  return (
    <View testID={testID} onLayout={onLayout} style={[styles.card, { backgroundColor: themeColors.card }]}>
      <View testID={`${testID}.header`}>
        {isLarge ? (
          <>
            {heading}
            {headerAction || clear ? (
              <View style={styles.actions}>
                {headerAction}
                {clear}
              </View>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.titleRow} testID={`${testID}.titleRow`}>
              {heading}
              {clear ?? (
                <View style={styles.hidden} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <TextLinkRoom label={t('common.clear')} isFlush isEndAligned testID={`${testID}.clearRoom`} />
                </View>
              )}
            </View>
            {headerAction ? <View style={styles.actions}>{headerAction}</View> : null}
          </>
        )}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.card,
  },
  heading: {
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  headingBesideClear: {
    flex: 1,
  },
  hidden: {
    opacity: 0,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.item,
  },
})
