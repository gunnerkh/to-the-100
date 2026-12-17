import { describe, expect, it } from 'vitest'
import { healthNumberTypes, healthNumberUnits, unitsByType } from './consts/healthNumberRules'
import { labTypeMapping, labUnitMapping, mapLabValues, type LabMapping } from './mapLabValues'
import { validateHealthReading } from './validateHealthReading'

// RF-66. The test that walks the whole extraction taxonomy is in core-ai-extraction (lab.mapping.test.ts); this file
// checks the mapping rules with the extraction spellings written out.

const today = '2026-12-17'
const dates = { measuredOn: '2026-12-01', today }

const only = (results: LabMapping[]): LabMapping => {
  expect(results).toHaveLength(1)
  return results[0] as LabMapping
}

describe('mapping tables', () => {
  it('maps every marker to a stored type and every unit to a stored unit', () => {
    for (const target of Object.values(labTypeMapping)) expect(healthNumberTypes).toContain(target.type)
    for (const unit of Object.values(labUnitMapping)) expect(healthNumberUnits).toContain(unit)
  })

  it('covers every stored type, so a lab report can fill each one', () => {
    const covered = new Set(Object.values(labTypeMapping).map((target) => target.type))
    expect([...covered].sort()).toEqual([...healthNumberTypes].sort())
  })
})

describe('mapLabValues', () => {
  it('keeps the printed unit and value (no conversion), rounded to the unit', () => {
    expect(only(mapLabValues([{ type: 'fastingGlucose', unit: 'mgPerDl', value: 97.4 }], dates))).toEqual({
      ok: true,
      sources: ['fastingGlucose'],
      reading: { type: 'fasting_glucose', value: 97, valueSecondary: null, unit: 'mg/dL', measuredOn: '2026-12-01' },
      confirm: null,
    })
    expect(only(mapLabValues([{ type: 'hba1c', unit: 'mmolPerMol', value: 43 }], dates))).toMatchObject({
      ok: true,
      reading: { type: 'hba1c', value: 43, unit: 'mmol/mol' },
    })
    expect(only(mapLabValues([{ type: 'nonHdl', unit: 'mmolPerL', value: 3.94 }], dates))).toMatchObject({
      ok: true,
      reading: { type: 'non_hdl_cholesterol', value: 3.9, unit: 'mmol/L' },
    })
  })

  it('keeps LDL and non-HDL apart', () => {
    const results = mapLabValues(
      [
        { type: 'ldl', unit: 'mgPerDl', value: 120 },
        { type: 'nonHdl', unit: 'mgPerDl', value: 150 },
      ],
      dates,
    )
    expect(results.map((result) => result.ok && result.reading.type)).toEqual(['ldl_cholesterol', 'non_hdl_cholesterol'])
  })

  it('every mapped reading passes validateHealthReading again unchanged', () => {
    const results = mapLabValues(
      [
        { type: 'bpSystolic', unit: 'mmHg', value: 128 },
        { type: 'hba1c', unit: 'percent', value: 6.1 },
        { type: 'bpDiastolic', unit: 'mmHg', value: 82 },
        { type: 'ldl', unit: 'mmolPerL', value: 3.2 },
      ],
      dates,
    )
    for (const result of results) {
      if (!result.ok) throw new Error(`expected a reading, got ${result.reason}`)
      const again = validateHealthReading({ ...result.reading, today })
      expect(again).toMatchObject({ ok: true, reading: result.reading })
    }
  })

  describe('blood pressure', () => {
    it('joins systolic and diastolic into one reading at the place of the first', () => {
      const results = mapLabValues(
        [
          { type: 'hba1c', unit: 'percent', value: 6.1 },
          { type: 'bpDiastolic', unit: 'mmHg', value: 82 },
          { type: 'fastingGlucose', unit: 'mmolPerL', value: 5.4 },
          { type: 'bpSystolic', unit: 'mmHg', value: 128 },
        ],
        dates,
      )
      expect(results.map((result) => result.sources)).toEqual([
        ['hba1c'],
        ['bpDiastolic', 'bpSystolic'],
        ['fastingGlucose'],
      ])
      expect(results[1]).toMatchObject({
        ok: true,
        reading: { type: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg' },
      })
    })

    it('cannot map one half on its own', () => {
      expect(only(mapLabValues([{ type: 'bpSystolic', unit: 'mmHg', value: 128 }], dates))).toEqual({
        ok: false,
        sources: ['bpSystolic'],
        reason: 'missingPair',
        problems: [],
      })
      expect(only(mapLabValues([{ type: 'bpDiastolic', unit: 'mmHg', value: 82 }], dates))).toMatchObject({
        ok: false,
        reason: 'missingPair',
      })
    })

    it('refuses a diastolic not below the systolic', () => {
      const result = only(
        mapLabValues(
          [
            { type: 'bpSystolic', unit: 'mmHg', value: 90 },
            { type: 'bpDiastolic', unit: 'mmHg', value: 95 },
          ],
          dates,
        ),
      )
      expect(result).toEqual({
        ok: false,
        sources: ['bpSystolic', 'bpDiastolic'],
        reason: 'notValid',
        problems: [{ field: 'valueSecondary', code: 'notBelowSystolic' }],
      })
    })

    it('passes the urgent and re-measure lines through for a reading taken today', () => {
      const result = only(
        mapLabValues(
          [
            { type: 'bpSystolic', unit: 'mmHg', value: 185 },
            { type: 'bpDiastolic', unit: 'mmHg', value: 100 },
          ],
          { measuredOn: today, today },
        ),
      )
      expect(result).toMatchObject({ ok: true, confirm: { lines: ['urgent', 'remeasure', 'doctor'] } })
    })
  })

  describe('cannot map', () => {
    it('an unknown type, including a name on Object.prototype', () => {
      for (const type of ['totalCholesterol', 'toString', '__proto__', '']) {
        expect(only(mapLabValues([{ type, unit: 'mmolPerL', value: 5 }], dates))).toEqual({
          ok: false,
          sources: [type],
          reason: 'unknownType',
          problems: [],
        })
      }
    })

    it('an unknown unit, including the stored spelling (only extraction spellings come in)', () => {
      for (const unit of ['gPerL', 'mg/dL', 'constructor']) {
        expect(only(mapLabValues([{ type: 'ldl', unit, value: 3 }], dates))).toMatchObject({
          ok: false,
          reason: 'unknownUnit',
        })
      }
    })

    it('a unit the stored type does not take', () => {
      expect(only(mapLabValues([{ type: 'hba1c', unit: 'mgPerDl', value: 6 }], dates))).toMatchObject({
        ok: false,
        reason: 'unitNotForType',
      })
      expect(only(mapLabValues([{ type: 'bpSystolic', unit: 'mmolPerL', value: 16 }], dates))).toMatchObject({
        ok: false,
        reason: 'unitNotForType',
      })
    })

    it('an impossible value, with the "Change to {unit}" hint from the entry checks', () => {
      expect(only(mapLabValues([{ type: 'hba1c', unit: 'percent', value: 42 }], dates))).toEqual({
        ok: false,
        sources: ['hba1c'],
        reason: 'notValid',
        problems: [{ field: 'value', code: 'blocked', suggestedUnit: 'mmol/mol' }],
      })
      expect(only(mapLabValues([{ type: 'fastingGlucose', unit: 'mmolPerL', value: 0.5 }], dates))).toMatchObject({
        ok: false,
        reason: 'notValid',
        problems: [{ field: 'value', code: 'blocked' }],
      })
    })

    it('a bad or future test date', () => {
      const glucose = [{ type: 'fastingGlucose', unit: 'mmolPerL', value: 5.4 }]
      expect(only(mapLabValues(glucose, { measuredOn: '2026-12-18', today }))).toMatchObject({
        reason: 'notValid',
        problems: [{ field: 'measuredOn', code: 'inFuture' }],
      })
      expect(only(mapLabValues(glucose, { measuredOn: '', today }))).toMatchObject({
        reason: 'notValid',
        problems: [{ field: 'measuredOn', code: 'invalidDate' }],
      })
    })

    it('a second reading of the same marker (the first one is used)', () => {
      const results = mapLabValues(
        [
          { type: 'fastingGlucose', unit: 'mmolPerL', value: 5.4 },
          { type: 'fastingGlucose', unit: 'mgPerDl', value: 97 },
        ],
        dates,
      )
      expect(results).toEqual([
        expect.objectContaining({ ok: true, reading: expect.objectContaining({ value: 5.4, unit: 'mmol/L' }) }),
        {
          ok: false,
          sources: ['fastingGlucose'],
          reason: 'duplicate',
          problems: [],
          dropped: { value: 97, unit: 'mg/dL' },
        },
      ])
    })

    it('a duplicate keeps the dropped value and unit, also for one half of blood pressure', () => {
      const results = mapLabValues(
        [
          { type: 'bpSystolic', unit: 'mmHg', value: 128 },
          { type: 'bpDiastolic', unit: 'mmHg', value: 82 },
          { type: 'bpSystolic', unit: 'mmHg', value: 141.5 },
        ],
        dates,
      )
      expect(results[0]).toMatchObject({ ok: true, reading: { value: 128, valueSecondary: 82 } })
      expect(results[1]).toEqual({
        ok: false,
        sources: ['bpSystolic'],
        reason: 'duplicate',
        problems: [],
        dropped: { value: 141.5, unit: 'mmHg' },
      })
    })

    it('only a duplicate carries a dropped value', () => {
      const results = mapLabValues(
        [
          { type: 'mystery', unit: 'mmHg', value: 1 },
          { type: 'hba1c', unit: 'percent', value: 42 },
        ],
        dates,
      )
      for (const result of results) expect(result).not.toHaveProperty('dropped')
    })

    it('never drops a value: one result per input, except the two blood pressure halves', () => {
      const results = mapLabValues(
        [
          { type: 'mystery', unit: 'mmHg', value: 1 },
          { type: 'ldl', unit: 'mgPerDl', value: 2000 },
          { type: 'ldl', unit: 'mgPerDl', value: 120 },
        ],
        dates,
      )
      expect(results.map((result) => !result.ok && result.reason)).toEqual(['unknownType', 'notValid', 'duplicate'])
    })
  })

  it('returns nothing for an empty report', () => {
    expect(mapLabValues([], dates)).toEqual([])
  })

  it('every stored type and unit pair is reachable from some extraction spelling', () => {
    for (const type of healthNumberTypes) {
      for (const unit of unitsByType[type]) {
        const marker = Object.entries(labTypeMapping).find(([, target]) => target.type === type)
        const spelling = Object.entries(labUnitMapping).find(([, stored]) => stored === unit)
        expect(marker, `${type}`).toBeDefined()
        expect(spelling, `${unit}`).toBeDefined()
      }
    }
  })
})
