import { useEffect, useRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type TextInputInstance } from 'react-native'
import { largeTextFontScale, spacing } from '../../consts'
import { cleanInchesText, cleanMainText, isWholeUnit, unitA11yKeys, unitLabelKeys, type MeasureUnit, type TypedMeasure } from '../../measureUnits'
import { MeasureField, type MeasureFieldProps } from './MeasureField'

export type MeasureInputProps = Pick<MeasureFieldProps, 'label' | 'isHidden' | 'isOutlined' | 'autoFocus' | 'testID'> & {
  typed: TypedMeasure
  unit: MeasureUnit
  onChange: (typed: TypedMeasure) => void
  // The person left the number: with feet and inches, both boxes.
  onLeave?: () => void
  ref?: Ref<TextInputInstance>
}

// A height, weight or waist in the unit in use: one box, or two for feet and inches: side by side, and
// from 150% text under each other, so that two digits fit beside a long unit.
export const MeasureInput = ({ typed, unit, onChange, onLeave, ref, testID, autoFocus, ...field }: MeasureInputProps) => {
  const { t, i18n } = useTranslation()
  const isStacked = useWindowDimensions().fontScale >= largeTextFontScale
  const boxStyle = isStacked ? undefined : styles.box
  const focused = useRef<'feet' | 'inches' | null>(null)
  const frame = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    },
    [],
  )
  const changeMain = (text: string) => onChange({ ...typed, main: cleanMainText(text, unit, i18n.language) })

  if (unit !== 'ftIn') {
    return (
      <MeasureField
        {...field}
        ref={ref}
        testID={testID}
        autoFocus={autoFocus}
        unitLabel={t(unitLabelKeys[unit])}
        unitA11y={t(unitA11yKeys[unit])}
        value={typed.main}
        onChangeText={changeMain}
        isWhole={isWholeUnit(unit)}
        onLeave={onLeave}
      />
    )
  }
  // Going from one box to the other isn't leaving: the next box has the focus a moment later.
  const leaveBox = (box: 'feet' | 'inches') => {
    if (focused.current === box) focused.current = null
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      if (focused.current === null) onLeave?.()
    })
  }
  return (
    <View style={isStacked ? styles.stack : styles.row} testID={`${testID}.boxes`}>
      <View style={boxStyle}>
        <MeasureField
          {...field}
          ref={ref}
          testID={testID}
          autoFocus={autoFocus}
          unitLabel={t('settings.units.ft')}
          unitA11y={t('settings.units.ftA11y')}
          value={typed.main}
          onChangeText={changeMain}
          isWhole
          onFocus={() => {
            focused.current = 'feet'
          }}
          onLeave={() => leaveBox('feet')}
        />
      </View>
      <View style={boxStyle}>
        <MeasureField
          {...field}
          testID={`${testID}.inches`}
          unitLabel={t('weeklyReview.waist.unitIn')}
          unitA11y={t('settings.units.inA11y')}
          value={typed.inches}
          isWhole
          onChangeText={(text) => onChange({ ...typed, inches: cleanInchesText(text) })}
          onFocus={() => {
            focused.current = 'inches'
          }}
          onLeave={() => leaveBox('inches')}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.card,
  },
  stack: {
    gap: spacing.item,
  },
  box: {
    flex: 1,
  },
})
