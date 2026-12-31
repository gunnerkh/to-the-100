import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { keepWeekdayWhole } from '../../japaneseBreaks'
import { AppText, TextLink } from '../OnboardingParts'

export type MeasureRowProps = {
  // Null while weight numbers are hidden.
  number: string | null
  date: string
  // Where a weight from the health app comes from, or null.
  note: string | null
  deleteA11yLabel: string
  onDelete: () => void
  deleteRef: Ref<ViewInstance>
  testID: string
}

// One weight or waist with its "Delete" (profile.md 6). A note stands under both, over the whole width. A screen reader hears
// it with the number and the date, before "Delete"; from 150% text it is drawn there too.
export const MeasureRow = ({ number, date, note, deleteA11yLabel, onDelete, deleteRef, testID }: MeasureRowProps) => {
  const { t } = useTranslation()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const drawnDate = keepWeekdayWhole(date)
  const texts = (
    <>
      {number === null ? null : <AppText variant="strong">{number}</AppText>}
      <AppText variant={number === null ? 'body' : 'secondary'} accessibilityLabel={drawnDate === date ? undefined : date}>
        {drawnDate}
      </AppText>
    </>
  )
  const link = <TextLink ref={deleteRef} label={t('profile.weights.delete')} accessibilityLabel={deleteA11yLabel} onPress={onDelete} isFlush={isLarge} testID={`${testID}.delete`} />
  if (note === null) {
    return (
      <View style={[styles.row, isLarge && styles.stacked]} testID={testID}>
        <View style={isLarge ? null : styles.texts}>{texts}</View>
        {link}
      </View>
    )
  }
  const noteText = <AppText variant="secondary">{note}</AppText>
  return (
    <View style={styles.withNote} testID={testID}>
      <View style={[styles.line, isLarge && styles.stacked]}>
        <View accessible accessibilityLabel={`${number === null ? date : `${number}, ${date}`}. ${note}`} style={isLarge ? null : styles.texts} testID={`${testID}.fromHealthApp`}>
          {texts}
          {isLarge ? <View style={styles.stackedNote}>{noteText}</View> : null}
        </View>
        {link}
      </View>
      {isLarge ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.note}>
          {noteText}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
    paddingVertical: spacing.item,
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 0,
  },
  withNote: {
    paddingVertical: spacing.item,
  },
  line: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
  },
  texts: {
    flex: 1,
  },
  note: {
    paddingVertical: 4,
  },
  stackedNote: {
    paddingTop: 4,
  },
})
