import { consentMarketFor } from './consts'
import { defaultHealthNumberSettings, type HealthNumberSettings } from '@tothe100/platform-storage'
import { hrefForAreaLink } from './areaRoutes'
import {
  checkStepOne,
  cleanNumberText,
  emergencyNumberFor,
  firstMissingField,
  formatReadingValue,
  isHealthNumberId,
  unitFor,
  unitSettingsChange,
  type EntryForm,
} from './healthNumberEntry'

// The number pad entry's rules (docs/design/health-numbers.md 4, 5; F7 test plan NF cases; design 13 cases 9-17).
const today = '2026-11-30'
const bp = (value: string, valueSecondary: string, measuredOn: string | null = today): EntryForm => ({
  number: 'bloodPressure',
  type: 'blood_pressure',
  value,
  valueSecondary,
  unit: 'mmHg',
  measuredOn,
})
const sugar = (change: Partial<EntryForm> = {}): EntryForm => ({
  number: 'bloodSugar',
  type: 'hba1c',
  value: '',
  valueSecondary: '',
  unit: 'percent',
  measuredOn: today,
  ...change,
})

describe('the reason line under "Next" (design 4.3; NF-03 to NF-10)', () => {
  it.each([
    ['both boxes empty', bp('', ''), 'top'],
    ['top only', bp('128', ''), 'bottom'],
    ['bottom only: the first missing field in screen order', bp('', '82'), 'top'],
    ['blood pressure, all filled', bp('128', '82'), null],
  ] as const)('blood pressure, %s', (_case, form, expected) => {
    expect(firstMissingField(form)).toBe(expected)
  })

  it.each([
    ['no test type yet', sugar({ type: null, unit: null }), 'type'],
    ['type chosen, no value', sugar(), 'value'],
    ['unit emptied (F7Q4: not reachable on screen)', sugar({ value: '6.1', unit: null }), 'unit'],
    ['date emptied (F7Q4: not reachable on screen)', sugar({ value: '6.1', measuredOn: null }), 'date'],
    ['all filled', sugar({ value: '6.1' }), null],
    ['all filled, then the value cleared', sugar({ value: '  ' }), 'value'],
  ] as const)('blood sugar, %s', (_case, form, expected) => {
    expect(firstMissingField(form)).toBe(expected)
  })
})

describe('what the number box keeps (design 4.4; case 10)', () => {
  it('mmol/L accepts "," and "." and shows the language separator', () => {
    expect(cleanNumberText('5,6', 'mmol/L', '.')).toBe('5.6')
    expect(cleanNumberText('5.6', 'mmol/L', ',')).toBe('5,6')
  })

  it('refuses a second decimal digit and a second separator', () => {
    expect(cleanNumberText('5.67', 'mmol/L', '.')).toBe('5.6')
    expect(cleanNumberText('5.6.', 'mmol/L', '.')).toBe('5.6')
  })

  it('keeps a trailing separator while typing', () => {
    expect(cleanNumberText('5,', 'percent', ',')).toBe('5,')
  })

  it('mg/dL, mmol/mol and mmHg refuse any separator', () => {
    expect(cleanNumberText('110.5', 'mg/dL', '.')).toBe('110')
    expect(cleanNumberText('42,', 'mmol/mol', '.')).toBe('42')
    expect(cleanNumberText('128.', 'mmHg', '.')).toBe('128')
  })

  it('drops anything that is not a digit (a dictated "128 " or a minus sign)', () => {
    expect(cleanNumberText(' -128 ', 'mmHg', '.')).toBe('128')
  })
})

describe('default and remembered units (design 4.5; ruling 1; case 9)', () => {
  it.each([
    ['AZ', 'az'],
    ['JP', 'jp'],
    ['US', 'us'],
    ['GB', 'uk'],
    ['DE', 'eu'],
    ['BR', 'ww'],
    [null, 'ww'],
  ] as const)('region %s is market %s', (region, market) => {
    expect(consentMarketFor(region)).toBe(market)
  })

  it('HbA1c: % in Azerbaijan and Japan, mmol/mol in the UK', () => {
    expect(unitFor('hba1c', 'az', defaultHealthNumberSettings)).toBe('percent')
    expect(unitFor('hba1c', 'jp', defaultHealthNumberSettings)).toBe('percent')
    expect(unitFor('hba1c', 'uk', defaultHealthNumberSettings)).toBe('mmol/mol')
  })

  it('a remembered unit wins over the market default', () => {
    const settings: HealthNumberSettings = { ...defaultHealthNumberSettings, glucoseUnit: 'mg/dL', cholesterolUnit: 'mg/dL' }
    expect(unitFor('fasting_glucose', 'az', settings)).toBe('mg/dL')
    expect(unitFor('non_hdl_cholesterol', 'az', settings)).toBe('mg/dL')
  })

  it('a switched unit is remembered for its number; the stored one is not written again', () => {
    expect(unitSettingsChange('hba1c', 'mmol/mol', defaultHealthNumberSettings)).toEqual({ hba1cUnit: 'mmol/mol' })
    expect(unitSettingsChange('ldl_cholesterol', 'mg/dL', defaultHealthNumberSettings)).toEqual({ cholesterolUnit: 'mg/dL' })
    expect(unitSettingsChange('fasting_glucose', 'mg/dL', { ...defaultHealthNumberSettings, glucoseUnit: 'mg/dL' })).toBeNull()
    expect(unitSettingsChange('blood_pressure', 'mmHg', defaultHealthNumberSettings)).toBeNull()
  })
})

describe('step 1 checks (design 4.7; ruling 2; cases 11, 12, 17)', () => {
  it('systolic 45 and 310 are blocked, on the top box', () => {
    expect(checkStepOne(bp('45', '30'), today)).toEqual({ ok: false, message: { kind: 'blocked', suggestedUnit: null }, fields: ['top'] })
    expect(checkStepOne(bp('310', '90'), today)).toMatchObject({ ok: false, fields: ['top'] })
  })

  it('HbA1c "42" in % is blocked and offers mmol/mol', () => {
    expect(checkStepOne(sugar({ value: '42' }), today)).toEqual({ ok: false, message: { kind: 'blocked', suggestedUnit: 'mmol/mol' }, fields: ['value'] })
  })

  it('a bottom number equal to or above the top number outlines both boxes', () => {
    const expected = { ok: false, message: { kind: 'bpOrder' }, fields: ['top', 'bottom'] }
    expect(checkStepOne(bp('80', '90'), today)).toEqual(expected)
    expect(checkStepOne(bp('120', '120'), today)).toEqual(expected)
  })

  it('a future date is blocked', () => {
    expect(checkStepOne(bp('128', '82', '2026-12-01'), today)).toMatchObject({ ok: false, message: { kind: 'futureDate' } })
  })

  it('band edges: 80 no sheet, 79 sheet, 180 sheet, 300 not blocked, 301 blocked', () => {
    expect(checkStepOne(bp('80', '60'), today)).toMatchObject({ ok: true, confirmLines: null })
    expect(checkStepOne(bp('79', '60'), today)).toMatchObject({ ok: true, confirmLines: ['urgent', 'remeasure', 'doctor'] })
    expect(checkStepOne(bp('180', '90'), today)).toMatchObject({ ok: true })
    expect(checkStepOne(bp('300', '90'), today)).toMatchObject({ ok: true })
    expect(checkStepOne(bp('301', '90'), today)).toMatchObject({ ok: false })
  })

  it('confirm band yesterday: the doctor line only (case 14)', () => {
    expect(checkStepOne(bp('185', '95', '2026-11-29'), today)).toMatchObject({ ok: true, confirmLines: ['doctor'] })
  })

  it('fasting sugar 2.8 mmol/L today: urgent and doctor; HbA1c 14.5 %: doctor only (case 15)', () => {
    expect(checkStepOne(sugar({ type: 'fasting_glucose', unit: 'mmol/L', value: '2,8' }), today)).toMatchObject({
      ok: true,
      confirmLines: ['urgent', 'doctor'],
    })
    expect(checkStepOne(sugar({ value: '14.5' }), today)).toMatchObject({ ok: true, confirmLines: ['doctor'] })
  })

  it('the reading keeps the unit as entered, never converted', () => {
    expect(checkStepOne(sugar({ type: 'fasting_glucose', unit: 'mg/dL', value: '110' }), today)).toMatchObject({
      ok: true,
      reading: { type: 'fasting_glucose', value: 110, valueSecondary: null, unit: 'mg/dL', measuredOn: today },
    })
  })
})

describe('shown values and the emergency number', () => {
  it('formats in the language: "128/82", "5,6" in Azerbaijani, "5.6" in Japanese', () => {
    expect(formatReadingValue({ value: 128, valueSecondary: 82, unit: 'mmHg' }, 'en')).toBe('128/82')
    expect(formatReadingValue({ value: 5.6, valueSecondary: null, unit: 'mmol/L' }, 'az')).toBe('5,6')
    expect(formatReadingValue({ value: 5.6, valueSecondary: null, unit: 'mmol/L' }, 'ja')).toBe('5.6')
  })

  // Halimat's review of #320: the value as typed, never with an added ",0" or ".0".
  it.each([
    [6, 'mmol/L', 'az', '6'],
    [6, 'mmol/L', 'en', '6'],
    [7, 'percent', 'ja', '7'],
    [5.25, 'mmol/L', 'az', '5,3'],
    [42, 'mmol/mol', 'en', '42'],
  ] as const)('a typed %s %s in %s shows as "%s"', (value, unit, language, shown) => {
    expect(formatReadingValue({ value, valueSecondary: null, unit }, language)).toBe(shown)
  })

  it.each([
    ['AZ', '112'],
    ['JP', '119'],
    ['US', '911'],
    ['GB', '999'],
    ['DE', '112'],
    [null, '112'],
  ] as const)('region %s calls %s (design 4.7)', (region, number) => {
    expect(emergencyNumberFor(region)).toBe(number)
  })
})

describe('entry points (design 3)', () => {
  it('"Add a reading" on area detail opens that number\'s entry; without a number, the chooser', () => {
    expect(hrefForAreaLink({ to: 'healthNumberEntry', number: 'cholesterol' })).toEqual({
      pathname: '/health-numbers/add',
      params: { number: 'cholesterol' },
    })
    expect(hrefForAreaLink({ to: 'healthNumberEntry', number: null })).toBe('/health-numbers/add')
  })

  it('only the three numbers are accepted from a link', () => {
    expect(isHealthNumberId('bloodSugar')).toBe(true)
    expect(isHealthNumberId('pulse')).toBe(false)
    expect(isHealthNumberId(undefined)).toBe(false)
  })
})
