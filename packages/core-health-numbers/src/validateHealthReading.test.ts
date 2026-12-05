import { describe, expect, it } from 'vitest'
import { entryChecks, healthNumberTypes, unitsByType } from './consts/healthNumberRules'
import { convertHealthValue, roundToUnit } from './convert'
import type { HealthReadingInput } from './types'
import { parseReadingNumber, safetyLines, validateHealthReading } from './validateHealthReading'

const today = '2026-12-05'

const bloodPressure: HealthReadingInput = {
  type: 'blood_pressure',
  value: 128,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn: '2026-12-01',
  today,
}

const glucose: HealthReadingInput = {
  type: 'fasting_glucose',
  value: '5,4',
  unit: 'mmol/L',
  measuredOn: '2026-11-20',
  today,
}

const hba1c: HealthReadingInput = { type: 'hba1c', value: 6.1, unit: 'percent', measuredOn: '2026-06-01', today }

const ldl: HealthReadingInput = { type: 'ldl_cholesterol', value: 3.2, unit: 'mmol/L', measuredOn: '2026-06-01', today }

const problemsOf = (input: HealthReadingInput) => {
  const result = validateHealthReading(input)
  return result.ok ? [] : result.problems
}

const confirmOf = (input: HealthReadingInput) => {
  const result = validateHealthReading(input)
  if (!result.ok) throw new Error(`expected a saveable reading, got ${JSON.stringify(result.problems)}`)
  return result.confirm
}

describe('convertHealthValue (ruling 1 factors)', () => {
  it('glucose: mg/dL = mmol/L x 18.0', () => {
    expect(convertHealthValue('fasting_glucose', 5, 'mmol/L', 'mg/dL')).toBeCloseTo(90, 9)
    expect(convertHealthValue('fasting_glucose', 99, 'mg/dL', 'mmol/L')).toBeCloseTo(5.5, 9)
  })

  it('cholesterol: mg/dL = mmol/L x 38.67', () => {
    expect(convertHealthValue('non_hdl_cholesterol', 4, 'mmol/L', 'mg/dL')).toBeCloseTo(154.68, 9)
  })

  it('HbA1c: mmol/mol = (% - 2.15) x 10.929', () => {
    expect(convertHealthValue('hba1c', 6.5, 'percent', 'mmol/mol')).toBeCloseTo(47.54, 2)
    expect(convertHealthValue('hba1c', 48, 'mmol/mol', 'percent')).toBeCloseTo(6.54, 2)
  })

  it('round-trips every allowed unit pair', () => {
    for (const type of healthNumberTypes) {
      for (const from of unitsByType[type]) {
        for (const to of unitsByType[type]) {
          const there = convertHealthValue(type, 12.34, from, to)
          expect(convertHealthValue(type, there, to, from)).toBeCloseTo(12.34, 9)
        }
      }
    }
  })

  it('throws for a unit the type does not allow', () => {
    expect(() => convertHealthValue('blood_pressure', 120, 'mmHg', 'mg/dL')).toThrow(RangeError)
  })
})

describe('roundToUnit (ruling 1 decimals)', () => {
  it('keeps the decimals of the unit, half away from zero', () => {
    expect(roundToUnit(127.5, 'mmHg')).toBe(128)
    expect(roundToUnit(4.35, 'percent')).toBe(4.4)
    expect(roundToUnit(5.45, 'mmol/L')).toBe(5.5)
    expect(roundToUnit(47.5, 'mmol/mol')).toBe(48)
    expect(roundToUnit(-1.5, 'mg/dL')).toBe(-2)
  })
})

describe('parseReadingNumber', () => {
  it.each([
    ['5,4', 5.4],
    [' 5.4 ', 5.4],
    ['120', 120],
    [120, 120],
  ])('reads %j', (raw, expected) => {
    expect(parseReadingNumber(raw)).toBe(expected)
  })

  it.each(['', 'abc', '5.4.1', '-5', '1e3', '5,', ',5', '1 200'])('refuses %j', (raw) => {
    expect(parseReadingNumber(raw)).toBeNull()
  })

  it('refuses NaN and infinity', () => {
    expect(parseReadingNumber(Number.NaN)).toBeNull()
    expect(parseReadingNumber(Number.POSITIVE_INFINITY)).toBeNull()
  })
})

describe('validateHealthReading', () => {
  it('saves an ordinary blood pressure reading as entered, without a confirm', () => {
    expect(validateHealthReading(bloodPressure)).toEqual({
      ok: true,
      reading: { type: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-12-01' },
      confirm: null,
    })
  })

  it('keeps mg/dL as mg/dL (never converted)', () => {
    expect(validateHealthReading({ ...glucose, value: '97', unit: 'mg/dL' })).toMatchObject({
      ok: true,
      reading: { value: 97, unit: 'mg/dL', valueSecondary: null },
      confirm: null,
    })
  })

  it('reads a comma decimal and rounds to the unit', () => {
    expect(validateHealthReading({ ...glucose, value: '5,46' })).toMatchObject({ ok: true, reading: { value: 5.5 } })
    expect(validateHealthReading({ ...bloodPressure, value: '127.6' })).toMatchObject({ ok: true, reading: { value: 128 } })
  })

  it('refuses a unit that does not belong to the type', () => {
    expect(problemsOf({ ...bloodPressure, unit: 'mg/dL' })).toEqual([{ field: 'unit', code: 'unitNotAllowed' }])
    expect(problemsOf({ ...glucose, unit: 'percent', measuredOn: '2027-01-01' })).toEqual([
      { field: 'unit', code: 'unitNotAllowed' },
      { field: 'measuredOn', code: 'inFuture' },
    ])
  })

  it('refuses text that is not a number', () => {
    expect(problemsOf({ ...glucose, value: '5.4 mmol' })).toEqual([{ field: 'value', code: 'notANumber' }])
  })

  describe('blocked values and the unit switch (ruling 2)', () => {
    it('offers "Change to mmol/mol" for HbA1c 42 %', () => {
      expect(problemsOf({ ...hba1c, value: 42 })).toEqual([{ field: 'value', code: 'blocked', suggestedUnit: 'mmol/mol' }])
    })

    it('offers % for HbA1c 6.5 mmol/mol', () => {
      expect(problemsOf({ ...hba1c, value: 6.5, unit: 'mmol/mol' })).toEqual([
        { field: 'value', code: 'blocked', suggestedUnit: 'percent' },
      ])
    })

    it('offers mg/dL for fasting sugar 100 mmol/L and mmol/L for 5 mg/dL... only when it fits', () => {
      expect(problemsOf({ ...glucose, value: '100' })).toEqual([{ field: 'value', code: 'blocked', suggestedUnit: 'mg/dL' }])
      expect(problemsOf({ ...glucose, value: '5', unit: 'mg/dL' })).toEqual([
        { field: 'value', code: 'blocked', suggestedUnit: 'mmol/L' },
      ])
    })

    it('offers mg/dL for LDL 130 mmol/L', () => {
      expect(problemsOf({ ...ldl, value: 130 })).toEqual([{ field: 'value', code: 'blocked', suggestedUnit: 'mg/dL' }])
    })

    it('gives no switch when no unit fits', () => {
      expect(problemsOf({ ...bloodPressure, value: 1280 })).toEqual([{ field: 'value', code: 'blocked' }])
      expect(problemsOf({ ...glucose, value: 0 })).toEqual([{ field: 'value', code: 'blocked' }])
      expect(problemsOf({ ...glucose, value: 2000, unit: 'mg/dL' })).toEqual([{ field: 'value', code: 'blocked' }])
    })

    it('blocks strictly below and strictly above, at every row of the table', () => {
      for (const [measure, rows] of Object.entries(entryChecks)) {
        const type = measure === 'diastolic' || measure === 'systolic' ? 'blood_pressure' : measure === 'hba1c' ? 'hba1c'
          : measure === 'fastingGlucose' ? 'fasting_glucose' : 'non_hdl_cholesterol'
        for (const [unit, bands] of Object.entries(rows)) {
          if (!bands || measure === 'diastolic') continue
          const input = { type, unit, measuredOn: '2026-11-01', today, valueSecondary: type === 'blood_pressure' ? 21 : null } as HealthReadingInput
          expect(validateHealthReading({ ...input, value: bands.blockBelow }).ok).toBe(true)
          expect(validateHealthReading({ ...input, value: bands.blockAbove }).ok).toBe(true)
          expect(problemsOf({ ...input, value: bands.blockAbove + 1 })[0]?.code).toBe('blocked')
        }
      }
    })
  })

  describe('blood pressure', () => {
    it('needs a diastolic value', () => {
      expect(problemsOf({ ...bloodPressure, valueSecondary: null })).toEqual([{ field: 'valueSecondary', code: 'missing' }])
      expect(problemsOf({ ...bloodPressure, valueSecondary: ' ' })).toEqual([{ field: 'valueSecondary', code: 'missing' }])
    })

    it('blocks a diastolic equal to or above the systolic', () => {
      expect(problemsOf({ ...bloodPressure, value: 90, valueSecondary: 90 })).toEqual([
        { field: 'valueSecondary', code: 'notBelowSystolic' },
      ])
    })

    it('blocks a diastolic outside 20 to 200', () => {
      expect(problemsOf({ ...bloodPressure, valueSecondary: 19 })).toEqual([{ field: 'valueSecondary', code: 'blocked' }])
      expect(problemsOf({ ...bloodPressure, value: 300, valueSecondary: 201 })).toEqual([
        { field: 'valueSecondary', code: 'blocked' },
      ])
    })

    it('reports both values when both are wrong', () => {
      expect(problemsOf({ ...bloodPressure, value: 'x', valueSecondary: 'y' })).toEqual([
        { field: 'value', code: 'notANumber' },
        { field: 'valueSecondary', code: 'notANumber' },
      ])
    })
  })

  it('refuses a second value on a lab type', () => {
    expect(problemsOf({ ...glucose, valueSecondary: 3 })).toEqual([{ field: 'valueSecondary', code: 'notExpected' }])
    expect(validateHealthReading({ ...glucose, valueSecondary: '' }).ok).toBe(true)
  })

  describe('confirm band and safety lines (ruling 2 and 4)', () => {
    it('asks at 180 systolic (at or above) but not at 179', () => {
      expect(confirmOf({ ...bloodPressure, value: 179 })).toBeNull()
      expect(confirmOf({ ...bloodPressure, value: 180 })).toEqual({ lines: ['doctor'] })
    })

    it('asks below 80 systolic, not at 80', () => {
      expect(confirmOf({ ...bloodPressure, value: 80, valueSecondary: 60 })).toBeNull()
      expect(confirmOf({ ...bloodPressure, value: 79, valueSecondary: 60 })).toEqual({ lines: ['doctor'] })
    })

    it('asks when only the diastolic is unusual', () => {
      expect(confirmOf({ ...bloodPressure, value: 150, valueSecondary: 120 })).toEqual({ lines: ['doctor'] })
      expect(confirmOf({ ...bloodPressure, value: 100, valueSecondary: 44 })).toEqual({ lines: ['doctor'] })
    })

    it('adds the urgent and re-measure lines for blood pressure measured today', () => {
      expect(confirmOf({ ...bloodPressure, value: 185, measuredOn: today })).toEqual({
        lines: ['urgent', 'remeasure', 'doctor'],
      })
    })

    it('adds only the urgent line for fasting sugar measured today, at both ends', () => {
      expect(confirmOf({ ...glucose, value: '2.9', measuredOn: today })).toEqual({ lines: ['urgent', 'doctor'] })
      expect(confirmOf({ ...glucose, value: '300', unit: 'mg/dL', measuredOn: today })).toEqual({ lines: ['urgent', 'doctor'] })
      expect(confirmOf({ ...glucose, value: '16.6' })).toBeNull()
    })

    it('never shows the urgent line for HbA1c or cholesterol, even today', () => {
      expect(confirmOf({ ...hba1c, value: 14, measuredOn: today })).toEqual({ lines: ['doctor'] })
      expect(confirmOf({ ...ldl, value: 10, measuredOn: today })).toEqual({ lines: ['doctor'] })
      expect(confirmOf({ ...ldl, value: 385, unit: 'mg/dL' })).toEqual({ lines: ['doctor'] })
    })

    it('safetyLines can be called for a lab card on its own', () => {
      expect(safetyLines('fasting_glucose', '2026-11-01', today)).toEqual(['doctor'])
      expect(safetyLines('blood_pressure', today, today)).toEqual(['urgent', 'remeasure', 'doctor'])
    })
  })

  describe('measurement date', () => {
    it('allows today and refuses tomorrow', () => {
      expect(validateHealthReading({ ...glucose, measuredOn: today }).ok).toBe(true)
      expect(problemsOf({ ...glucose, measuredOn: '2026-12-06' })).toEqual([{ field: 'measuredOn', code: 'inFuture' }])
    })

    it('saves an old reading (it just does not count)', () => {
      expect(validateHealthReading({ ...glucose, measuredOn: '2019-01-01' }).ok).toBe(true)
    })

    it.each(['2026-02-30', '2026-13-01', '5 Dec 2026', ''])('refuses %j', (measuredOn) => {
      expect(problemsOf({ ...glucose, measuredOn })).toEqual([{ field: 'measuredOn', code: 'invalidDate' }])
    })

    it('refuses a broken today', () => {
      expect(problemsOf({ ...glucose, today: '2026-12-5' })).toEqual([{ field: 'measuredOn', code: 'invalidDate' }])
    })

    it('reports the date with a value problem', () => {
      expect(problemsOf({ ...glucose, value: '100', measuredOn: '2027-01-01' })).toEqual([
        { field: 'value', code: 'blocked', suggestedUnit: 'mg/dL' },
        { field: 'measuredOn', code: 'inFuture' },
      ])
    })
  })
})
