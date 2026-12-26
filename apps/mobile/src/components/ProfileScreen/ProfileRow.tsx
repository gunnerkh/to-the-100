import { useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { CardRowButton } from '../CardRow'
import { AppText } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'

export type ProfileRowProps = {
  label: string
  // Null: not added yet, shown as "—".
  value: string | null
  onPress: () => void
  testID: string
  ref?: Ref<ViewInstance>
}

// A label and its value. When the two don't fit on one line, and from 150% text, the value stands under its label
// (profile 3). Neither is cut.
export const ProfileRow = ({ label, value, onPress, testID, ref }: ProfileRowProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const [room, setRoom] = useState(0)
  const [needed, setNeeded] = useState<number | null>(null)
  const isOneLine = !isLarge && (needed === null || needed <= room)
  const shown = value ?? '—'
  return (
    <CardRowButton
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={value === null ? t('profile.rowEmptyA11y', { label }) : `${label}, ${value}`}
      onPress={onPress}
      testID={testID}
    >
      <View style={styles.row}>
        <View style={[styles.texts, isOneLine && styles.oneLine]} onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)} testID={`${testID}.texts`}>
          <View style={isOneLine && styles.label}>
            <AppText>{label}</AppText>
          </View>
          <AppText>{shown}</AppText>
        </View>
        <SmallIcon name="chevron-forward" size={24} color={themeColors.accent} />
      </View>
      {isLarge ? null : (
        <View style={styles.measureRoom} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.measured} onLayout={({ nativeEvent }) => setNeeded(Math.ceil(nativeEvent.layout.width))} testID={`${testID}.measured`}>
            <AppText>{label}</AppText>
            <AppText>{shown}</AppText>
          </View>
        </View>
      )}
    </CardRowButton>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  texts: {
    flex: 1,
  },
  oneLine: {
    flexDirection: 'row',
    gap: spacing.cardGap,
  },
  label: {
    flex: 1,
  },
  // Wide enough that nothing wraps, and drawn nowhere.
  measureRoom: {
    position: 'absolute',
    width: 2000,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
  measured: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: spacing.cardGap,
  },
})
