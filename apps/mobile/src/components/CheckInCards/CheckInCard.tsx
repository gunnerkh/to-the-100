import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type LayoutChangeEvent, type ViewInstance } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'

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
  // Extra link on the title row ("Need help?" on the mood card).
  headerAction?: ReactNode
  children: ReactNode
  onLayout?: (event: LayoutChangeEvent) => void
  headerRef?: RefObject<ViewInstance | null>
}

// One topic per card, 16 pt padding, 14 pt corners (design README 3). "Clear" shows once the card has an answer and
// is the one visible way back to "not answered". The title row wraps, so at 200% Clear moves under the title.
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
  return (
    <View testID={testID} onLayout={onLayout} style={[styles.card, { borderColor: themeColors.border, backgroundColor: themeColors.background }]}>
      <View ref={headerRef} accessible accessibilityRole="header" style={styles.heading}>
        {eyebrow ? <AppText variant="secondary">{eyebrow}</AppText> : null}
        <AppText variant="question">{title}</AppText>
      </View>
      {isAnswered || headerAction ? (
        <View style={styles.actions}>
          {headerAction}
          {isAnswered ? (
            <TextLink
              label={t('checkIn.clear')}
              accessibilityLabel={t('checkIn.clearA11yLabel', { card: cardName })}
              onPress={onClear}
              testID={`${testID}.clear`}
            />
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.card,
  },
  heading: {
    gap: 4,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.item,
  },
})
