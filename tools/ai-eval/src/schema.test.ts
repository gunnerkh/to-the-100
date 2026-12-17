import { describe, expect, it } from 'vitest'
import { validateExtraction, validateExtractionValue } from './schema'

const valid = {
  imageKind: 'meal',
  goodGroups: ['beansLentilsSoy', 'vegetables'],
  limitGroups: ['verySalty'],
  drinks: [{ kind: 'tea', volumeMl: 200 }],
  confidence: 'high',
}

const rejectReason = (value: unknown): string | null => {
  const result = validateExtractionValue(value)
  return result.ok ? null : result.reason
}

describe('validateExtraction', () => {
  it('accepts a well-formed output', () => {
    const result = validateExtraction(JSON.stringify(valid))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.value.goodGroups).toEqual(['beansLentilsSoy', 'vegetables'])
  })

  it('accepts empty lists', () => {
    expect(rejectReason({ ...valid, goodGroups: [], limitGroups: [], drinks: [] })).toBeNull()
  })

  it('rejects text that is not JSON', () => {
    expect(validateExtraction('Sure! This looks like a healthy salad.')).toMatchObject({ ok: false, reason: 'invalidJson' })
  })

  it('rejects JSON wrapped in prose or code fences', () => {
    expect(validateExtraction(`\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``)).toMatchObject({ ok: false, reason: 'invalidJson' })
  })

  it('rejects oversized output before parsing', () => {
    expect(validateExtraction(' '.repeat(5000))).toMatchObject({ ok: false, reason: 'tooLarge' })
  })

  it('rejects non-object roots', () => {
    expect(rejectReason([valid])).toBe('notAnObject')
    expect(rejectReason(null)).toBe('notAnObject')
    expect(rejectReason('meal')).toBe('notAnObject')
  })
})

describe('no free text, no mood', () => {
  it.each(['mood', 'emotion', 'userFeeling', 'sentiment', 'advice', 'healthTip', 'notes', 'description', 'explanation', 'calories'])(
    'rejects the field "%s" as forbidden',
    (field) => {
      expect(rejectReason({ ...valid, [field]: 'anything' })).toBe('forbiddenField')
    },
  )

  it('rejects any other unknown field', () => {
    expect(rejectReason({ ...valid, dishName: 'plov' })).toBe('unknownField')
    expect(rejectReason({ ...valid, portion: 2 })).toBe('unknownField')
  })

  it('rejects extra fields inside drinks', () => {
    expect(rejectReason({ ...valid, drinks: [{ kind: 'beer', volumeMl: 500, comment: 'large' }] })).toBe('forbiddenField')
    expect(rejectReason({ ...valid, drinks: [{ kind: 'beer', volumeMl: 500, abv: 0.05 }] })).toBe('unknownField')
  })

  it('does not echo model text in the reject detail', () => {
    const result = validateExtractionValue({ ...valid, advice: 'Eat less salt and see a doctor' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.detail).not.toContain('doctor')
  })

  it('does not echo a key the model wrote in the reject detail (RF-64)', () => {
    const unknown = validateExtractionValue({ ...valid, insulinForMyDiabetes: 4 })
    expect(unknown).toMatchObject({ ok: false, reason: 'unknownField' })
    if (!unknown.ok) expect(unknown.detail).not.toContain('insulin')
    const forbidden = validateExtractionValue({ ...valid, noteAboutMyLiver: 'x' })
    expect(forbidden).toMatchObject({ ok: false, reason: 'forbiddenField' })
    if (!forbidden.ok) expect(forbidden.detail).not.toContain('Liver')
  })
})

describe('enum-only fields', () => {
  it('rejects missing fields', () => {
    const { confidence: _confidence, ...withoutConfidence } = valid
    expect(rejectReason(withoutConfidence)).toBe('missingField')
  })

  it('rejects values outside the enums', () => {
    expect(rejectReason({ ...valid, goodGroups: ['salad'] })).toBe('invalidEnumValue')
    expect(rejectReason({ ...valid, limitGroups: ['vegetables'] })).toBe('invalidEnumValue')
    expect(rejectReason({ ...valid, goodGroups: ['verySalty'] })).toBe('invalidEnumValue')
    expect(rejectReason({ ...valid, imageKind: 'selfie' })).toBe('invalidEnumValue')
    expect(rejectReason({ ...valid, confidence: 0.9 })).toBe('invalidEnumValue')
    expect(rejectReason({ ...valid, drinks: [{ kind: 'kombucha', volumeMl: 200 }] })).toBe('invalidEnumValue')
  })

  it('is case sensitive', () => {
    expect(rejectReason({ ...valid, goodGroups: ['Vegetables'] })).toBe('invalidEnumValue')
  })

  it('rejects duplicates', () => {
    expect(rejectReason({ ...valid, goodGroups: ['fruit', 'fruit'] })).toBe('duplicateValue')
  })

  it('rejects a list that is not an array', () => {
    expect(rejectReason({ ...valid, goodGroups: 'fruit' })).toBe('invalidEnumValue')
  })
})

describe('drinks', () => {
  it('requires whole millilitres in range; strength is never accepted from the model', () => {
    expect(rejectReason({ ...valid, drinks: [{ kind: 'beer', volumeMl: 0 }] })).toBe('invalidNumber')
    expect(rejectReason({ ...valid, drinks: [{ kind: 'beer', volumeMl: 330.5 }] })).toBe('invalidNumber')
    expect(rejectReason({ ...valid, drinks: [{ kind: 'beer', volumeMl: 5000 }] })).toBe('invalidNumber')
    expect(rejectReason({ ...valid, drinks: [{ kind: 'beer', volumeMl: '500' }] })).toBe('invalidNumber')
  })

  it('limits the number of drinks', () => {
    const drinks = Array.from({ length: 11 }, () => ({ kind: 'water', volumeMl: 200 }))
    expect(rejectReason({ ...valid, drinks })).toBe('tooManyItems')
  })
})

describe('consistency', () => {
  it('rejects groups on a photo marked as not food', () => {
    expect(rejectReason({ ...valid, imageKind: 'notFood' })).toBe('inconsistent')
    expect(rejectReason({ ...valid, imageKind: 'notFood', goodGroups: [], limitGroups: [], drinks: [] })).toBeNull()
  })

  it('requires a drink on a drink-only photo', () => {
    expect(rejectReason({ ...valid, imageKind: 'drinkOnly', goodGroups: [], limitGroups: [], drinks: [] })).toBe('inconsistent')
  })
})
