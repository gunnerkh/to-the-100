import { createI18n } from '@tothe100/core-i18n'
import { checkBirthYear, checkMeasure } from './measureCheck'
import { cleanInchesText, cleanMainText, hasNumber, measureText, measureUnitFor, metricOf, typedFrom, unitsForRegion, type MeasureUnit } from './measureUnits'

const typed = (main: string, inches = '') => ({ main, inches })
const outcomeOf = (kind: 'height' | 'weight' | 'waist', main: string, unit: MeasureUnit, inches = '') => checkMeasure(kind, metricOf(typed(main, inches), unit)).outcome

describe('units', () => {
  it('follow the region until one is chosen', () => {
    expect(unitsForRegion('US')).toEqual({ weight: 'lb', length: 'ftIn' })
    for (const region of ['GB', 'AZ', 'JP', null]) expect(unitsForRegion(region)).toEqual({ weight: 'kg', length: 'cm' })
  })

  it('a waist is in inches, never in feet', () => {
    const units = { weight: 'lb', length: 'ftIn' } as const
    expect([measureUnitFor('weight', units), measureUnitFor('height', units), measureUnitFor('waist', units)]).toEqual(['lb', 'ftIn', 'in'])
    expect(measureUnitFor('waist', { weight: 'lb', length: 'cm' })).toBe('cm')
  })
})

// profile.md 9, item 1: a number on each side of a limit has the same answer in every unit.
describe('the limits in every unit', () => {
  it.each([
    ['height', '119', 'cm', '', 'ask'],
    ['height', '3', 'ftIn', '10', 'ask'],
    ['height', '165', 'cm', '', 'save'],
    ['height', '5', 'ftIn', '5', 'save'],
    ['height', '5', 'ftIn', '', 'save'],
    ['height', '5', 'ftIn', '12', 'refused'],
    ['height', '', 'ftIn', '5', 'refused'],
    ['height', '400', 'cm', '', 'refused'],
    ['height', '13', 'ftIn', '1', 'refused'],
    ['weight', '72', 'kg', '', 'save'],
    ['weight', '159', 'lb', '', 'save'],
    ['weight', '.', 'lb', '', 'refused'],
    ['waist', '49', 'cm', '', 'ask'],
    ['waist', '19', 'in', '', 'ask'],
    ['waist', '34', 'in', '', 'save'],
    ['waist', '99', 'in', '', 'refused'],
  ] as const)('%s %s %s %s: %s', (kind, main, unit, inches, outcome) => {
    expect(outcomeOf(kind, main, unit, inches)).toBe(outcome)
  })

  it('159 lb is 72.1 kg', () => {
    expect(checkMeasure('weight', metricOf(typed('159'), 'lb'))).toEqual({ value: 72.1, outcome: 'save' })
  })
})

describe('checkBirthYear, by the age reached this year', () => {
  const now = new Date(2026, 11, 26)
  it.each([
    [1905, 'year'],
    [1906, 'ask'],
    [1925, 'ask'],
    [1926, 'save'],
    [2007, 'save'],
    [2008, 'age'],
    [2009, 'adultsOnly'],
    [2026, 'adultsOnly'],
    [2027, 'adultsOnly'],
    [19, 'year'],
    [NaN, 'year'],
  ] as const)('%s: %s', (year, answer) => {
    expect(checkBirthYear(year, now)).toBe(answer)
  })
})

describe('typing and showing', () => {
  it('feet and inches take whole numbers, the rest one separator', () => {
    expect(cleanMainText('5.5', 'ftIn', 'en')).toBe('55')
    expect(cleanInchesText('1a12')).toBe('11')
    expect(cleanMainText('72,5', 'kg', 'az')).toBe('72,5')
    expect(hasNumber(typed('.'), 'kg')).toBe(false)
    expect(hasNumber(typed('', '5'), 'ftIn')).toBe(true)
    expect(hasNumber(typed('', '5'), 'cm')).toBe(false)
  })

  it('a saved number in another unit', () => {
    expect(typedFrom(165, 'ftIn', 'en')).toEqual({ main: '5', inches: '5' })
    expect(typedFrom(182.9, 'ftIn', 'en')).toEqual({ main: '6', inches: '0' })
    expect(typedFrom(72.1, 'lb', 'en')).toEqual({ main: '159', inches: '' })
    expect(typedFrom(72.5, 'kg', 'az').main).toBe('72,5')
    expect(cleanMainText('159.5', 'lb', 'en')).toBe('159')
  })

  // The range that can be saved, in steps of what can be typed.
  const steps = (from: number, to: number, perUnit: number) => Array.from({ length: Math.floor((to - from) * perUnit) + 1 }, (_, index) => String((from * perUnit + index) / perUnit))
  it.each([
    ['weight', 'kg', steps(20, 400, 10)],
    ['weight', 'lb', steps(40, 890, 1)],
    ['waist', 'cm', steps(30, 250, 10)],
    ['waist', 'in', steps(11, 99, 10)],
    ['height', 'cm', steps(50, 260, 10)],
  ] as const)('a %s in %s comes back as it was typed', (kind, unit, numbers) => {
    const accepted = numbers.map((main) => ({ main, check: checkMeasure(kind, metricOf(typed(main), unit)) })).filter(({ check }) => check.outcome !== 'refused')
    expect(accepted.length).toBeGreaterThan(300)
    expect(accepted.filter(({ main, check }) => typedFrom(check.value, unit, 'en').main !== main)).toEqual([])
  })

  it('a height in feet and inches comes back as it was typed', () => {
    for (let total = 48; total <= 95; total += 1) {
      const height = typed(String(Math.floor(total / 12)), String(total % 12))
      expect(typedFrom(checkMeasure('height', metricOf(height, 'ftIn')).value, 'ftIn', 'en')).toEqual(height)
    }
  })

  it('has its unit', () => {
    const { t } = createI18n({ language: 'en' })
    expect(measureText(t, typed('5', '5'), 'ftIn', 'en').replace(/\u00A0/g, ' ')).toBe('5 ft 5 in')
    expect(measureText(t, typed('5'), 'ftIn', 'en').replace(/\u00A0/g, ' ')).toBe('5 ft 0 in')
    expect(measureText(t, typed('172'), 'lb', 'en')).toBe('172\u00A0lb')
    expect(measureText(t, typed('172'), 'cm', 'en')).toBe('172\u00A0cm')
  })
})
