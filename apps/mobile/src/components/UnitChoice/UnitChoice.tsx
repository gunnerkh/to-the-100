import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing, type MeasureKind } from '../../consts'
import { useOnboarding, useUnitChoice, type UnitChoiceSetting } from '../../hooks'
import { measureUnitFor, unitA11yKeys, unitLabelKeys, type LengthUnit, type WeightUnit } from '../../measureUnits'
import { FittingChoice, StatusMessage } from '../OnboardingParts'

const weightUnits: readonly WeightUnit[] = ['kg', 'lb']
const lengthUnits: readonly LengthUnit[] = ['cm', 'ftIn']

export type UnitChoiceProps = {
  setting: UnitChoiceSetting
  // The waist writes the second length unit as "in".
  kind: MeasureKind
  // `<testID>.<unit>`.
  testID: string
}

// kg or lb, cm or feet and inches: the same setting in Me and under every number field (language-and-units.md 1).
export const UnitChoice = ({ setting, kind, testID }: UnitChoiceProps) => {
  const { t } = useTranslation()
  const { units, failed, chooseWeight, chooseLength } = useUnitChoice(setting)
  const optionFor = <Unit extends WeightUnit | LengthUnit>(value: Unit) => {
    const unit = measureUnitFor(kind, { ...units, [kind === 'weight' ? 'weight' : 'length']: value })
    return { value, label: t(unitLabelKeys[unit]), accessibilityLabel: t(unitA11yKeys[unit]), testID: `${testID}.${unit}` }
  }
  return (
    <View style={styles.group}>
      {kind === 'weight' ? (
        <FittingChoice
          accessibilityLabel={t('settings.units.weight')}
          options={weightUnits.map(optionFor)}
          selected={units.weight}
          onSelect={chooseWeight}
          testID={`${testID}.weightUnits`}
        />
      ) : (
        <FittingChoice
          accessibilityLabel={t('settings.units.length')}
          options={lengthUnits.map(optionFor)}
          selected={units.length}
          onSelect={chooseLength}
          testID={`${testID}.lengthUnits`}
        />
      )}
      {failed ? <StatusMessage text={t('common.saveError')} notice={failed} testID={`${testID}.saveError`} /> : null}
    </View>
  )
}

// The choice under a number field, in the unit test IDs of the entry screens. None in a build without the setting (tests).
export const EntryUnitChoice = ({ kind }: { kind: MeasureKind }) => {
  const { units } = useOnboarding().services
  return units ? <UnitChoice setting={units} kind={kind} testID="area.add.unit" /> : null
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.item,
  },
})
