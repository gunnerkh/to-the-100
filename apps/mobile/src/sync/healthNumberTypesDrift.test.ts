import {
  healthNumberTypes,
  healthNumberUnits,
  unitsByType,
  type HealthNumberSource,
  type HealthNumberType,
  type HealthNumberUnit,
  type TargetRangeAnswer,
} from '@tothe100/core-health-numbers'
import type {
  HealthNumberRowSource,
  HealthNumberRowType,
  HealthNumberRowUnit,
  HealthNumberSettings,
  TargetRangeRowAnswer,
} from '@tothe100/platform-storage'
import {
  healthNumberWireSources,
  healthNumberWireTypes,
  healthNumberWireUnits,
  unitsForType,
  type HealthNumberSettingsSyncRecord,
  type HealthNumberWireSource,
  type HealthNumberWireType,
  type HealthNumberWireUnit,
  type TargetRangeWireAnswer,
} from '@tothe100/platform-sync'

// RF-20 drift guard (Hirao, PR #230 review): the health number types and units exist three times, in
// core-health-numbers (the entry rules), platform-sync (the wire contract, mirroring the server's CHECKs) and
// platform-storage (the phone's rows). The app sits above all three, so it checks they agree. A new type or unit
// fails here until every layer, and the backend migration, has it.

/** True only when A and B are the same set of values. Used with `satisfies true` so a mismatch fails typecheck. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

const sorted = (values: readonly string[]) => [...values].sort()

describe('health number types and units agree across layers (RF-20)', () => {
  it('the wire types are the entry types', () => {
    expect(sorted(healthNumberWireTypes)).toEqual(sorted(healthNumberTypes))
  })

  it('the wire units are the entry units', () => {
    expect(sorted(healthNumberWireUnits)).toEqual(sorted(healthNumberUnits))
  })

  it.each(healthNumberTypes)('%s allows the same units on the wire as at entry', (type) => {
    expect(sorted(unitsForType[type])).toEqual(sorted(unitsByType[type]))
  })

  it('the remembered units in the settings are the units each number allows', () => {
    // Settings units are typed in storage and on the wire (checked below); here their values against the entry rules.
    expect(sorted(unitsByType.fasting_glucose)).toEqual(['mg/dL', 'mmol/L'])
    expect(sorted(unitsByType.hba1c)).toEqual(['mmol/mol', 'percent'])
    expect(sorted(unitsByType.ldl_cholesterol)).toEqual(['mg/dL', 'mmol/L'])
    expect(sorted(unitsByType.non_hdl_cholesterol)).toEqual(['mg/dL', 'mmol/L'])
  })

  // Blood pressure from the health app is never entered, so it is no source of core-health-numbers.
  it('the sources are the same, and `health` on the wire', () => {
    const entrySources: readonly HealthNumberSource[] = ['manual', 'lab_photo']
    expect(sorted(healthNumberWireSources)).toEqual(sorted([...entrySources, 'health']))
  })

  it('the storage row types match core-health-numbers and the wire (checked by typecheck)', () => {
    const checks = [
      true satisfies Same<HealthNumberRowType, HealthNumberType>,
      true satisfies Same<HealthNumberWireType, HealthNumberType>,
      true satisfies Same<HealthNumberRowUnit, HealthNumberUnit>,
      true satisfies Same<HealthNumberWireUnit, HealthNumberUnit>,
      true satisfies Same<HealthNumberRowSource, HealthNumberSource>,
      true satisfies Same<HealthNumberWireSource, HealthNumberSource | 'health'>,
      true satisfies Same<TargetRangeWireAnswer, TargetRangeAnswer>,
      true satisfies Same<TargetRangeRowAnswer, TargetRangeAnswer>,
      true satisfies Same<HealthNumberSettings['glucoseUnit'], HealthNumberSettingsSyncRecord['glucoseUnit']>,
      true satisfies Same<HealthNumberSettings['hba1cUnit'], HealthNumberSettingsSyncRecord['hba1cUnit']>,
      true satisfies Same<HealthNumberSettings['cholesterolUnit'], HealthNumberSettingsSyncRecord['cholesterolUnit']>,
    ]
    expect(checks.every(Boolean)).toBe(true)
  })
})
