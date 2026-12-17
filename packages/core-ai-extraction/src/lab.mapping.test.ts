import {
  entryChecks,
  entryMeasureByType,
  labTypeMapping,
  labUnitMapping,
  mapLabValues,
  validateHealthReading,
  type LabCantMapReason,
  type LabValue,
} from '@tothe100/core-health-numbers'
import { describe, expect, it } from 'vitest'
import { validateLab } from './lab.ts'
import { labMarkers, labUnits, labUnitsByMarker, type LabMarker, type LabUnit } from './taxonomy.ts'

// RF-66 (G-08). Every lab marker the model may return needs an entry in `labTypeMapping`, and every unit an entry in
// `labUnitMapping` (core-health-numbers). Then every marker/unit pair the schema allows must map to a reading that
// passes `validateHealthReading`, unless that pair is listed in `cantMapByDesign` below with its reason. Adding a
// marker or unit to taxonomy.ts without those entries fails this file.

/** Pairs the schema allows that are deliberately not stored yet, with the reason. Empty: every pair maps today. */
const cantMapByDesign: Partial<Record<`${LabMarker}/${LabUnit}`, LabCantMapReason>> = {}

/** What each extraction unit means, written out here so the mapping is not checked against itself. */
const storedSpelling: Record<LabUnit, string> = {
  mmHg: 'mmHg',
  percent: 'percent',
  mmolPerMol: 'mmol/mol',
  mgPerDl: 'mg/dL',
  mmolPerL: 'mmol/L',
}

const dates = { measuredOn: '2026-12-01', today: '2026-12-17' }

const targetOf = (marker: string) => (Object.hasOwn(labTypeMapping, marker) ? labTypeMapping[marker] : undefined)

/** A value the entry checks accept and that asks for no confirm: the bottom of the ordinary band. */
const ordinaryValue = (marker: LabMarker, unit: LabUnit): number => {
  const target = targetOf(marker)
  const stored = Object.hasOwn(labUnitMapping, unit) ? labUnitMapping[unit] : undefined
  if (!target || !stored) return 1
  const measure = target.part === 'diastolic' ? 'diastolic' : entryMeasureByType[target.type]
  return entryChecks[measure][stored]?.confirmBelow ?? 1
}

/** Blood pressure needs both halves: add the other marker of the same stored type. */
const withPartner = (marker: LabMarker, unit: LabUnit): LabValue[] => {
  const own = { type: marker, unit, value: ordinaryValue(marker, unit) }
  const target = targetOf(marker)
  if (!target || target.part === 'value') return [own]
  const partner = labMarkers.find((other) => other !== marker && targetOf(other)?.type === target.type)
  if (!partner) return [own]
  const partnerValue = { type: partner, unit, value: ordinaryValue(partner, unit) }
  return target.part === 'systolic' ? [own, partnerValue] : [partnerValue, own]
}

describe('lab extraction vocabulary to storage (RF-66)', () => {
  it.each(labMarkers)('marker %s has a mapping decision', (marker) => {
    expect(Object.hasOwn(labTypeMapping, marker), `add ${marker} to labTypeMapping in core-health-numbers`).toBe(true)
  })

  it.each(labUnits)('unit %s has a mapping decision', (unit) => {
    expect(Object.hasOwn(labUnitMapping, unit), `add ${unit} to labUnitMapping in core-health-numbers`).toBe(true)
  })

  it('maps nothing the extraction schema cannot return (no stale entries)', () => {
    expect(Object.keys(labTypeMapping).sort()).toEqual([...labMarkers].sort())
    expect(Object.keys(labUnitMapping).sort()).toEqual([...labUnits].sort())
  })

  const allowedPairs = labMarkers.flatMap((marker) => labUnitsByMarker[marker].map((unit) => [marker, unit] as const))

  it.each(allowedPairs)('%s in %s maps to a valid reading, or is listed as can\'t map', (marker, unit) => {
    const results = mapLabValues(withPartner(marker, unit), dates)
    expect(results).toHaveLength(1)
    const result = results[0]
    const listed = cantMapByDesign[`${marker}/${unit}`]
    if (listed) {
      expect(result).toMatchObject({ ok: false, reason: listed })
      return
    }
    if (!result?.ok) throw new Error(`${marker}/${unit}: ${result?.reason} ${JSON.stringify(result?.problems)}`)
    expect(result.sources).toContain(marker)
    expect(result.reading.unit).toBe(storedSpelling[unit])
    expect(validateHealthReading({ ...result.reading, today: dates.today })).toMatchObject({ ok: true, reading: result.reading })
  })

  it('a unit the schema does not allow for a marker is never stored under that marker', () => {
    for (const marker of labMarkers) {
      for (const unit of labUnits) {
        if (labUnitsByMarker[marker].includes(unit)) continue
        const results = mapLabValues(withPartner(marker, unit), dates)
        expect(results.some((result) => result.ok), `${marker}/${unit}`).toBe(false)
      }
    }
  })

  it('a full validated lab report maps value by value', () => {
    const raw = JSON.stringify({
      readings: [
        { marker: 'bpSystolic', value: 132, unit: 'mmHg', confidence: 0.9 },
        { marker: 'bpDiastolic', value: 84, unit: 'mmHg', confidence: 0.9 },
        { marker: 'hba1c', value: 5.9, unit: 'percent', confidence: 0.8 },
        { marker: 'fastingGlucose', value: 104, unit: 'mgPerDl', confidence: 0.8 },
        { marker: 'ldl', value: 3.1, unit: 'mmolPerL', confidence: 0.7 },
        { marker: 'nonHdl', value: 3.9, unit: 'mmolPerL', confidence: 0.7 },
      ],
      testDate: '2026-12-01',
    })
    const lab = validateLab(raw)
    if (!lab.ok) throw new Error('fixture should validate')
    const values = lab.value.readings.map(({ marker, unit, value }) => ({ type: marker, unit, value }))
    const results = mapLabValues(values, { measuredOn: lab.value.testDate ?? '', today: dates.today })
    expect(results.map((result) => result.ok && [result.reading.type, result.reading.unit])).toEqual([
      ['blood_pressure', 'mmHg'],
      ['hba1c', 'percent'],
      ['fasting_glucose', 'mg/dL'],
      ['ldl_cholesterol', 'mmol/L'],
      ['non_hdl_cholesterol', 'mmol/L'],
    ])
  })
})
