import { describe, expect, it } from 'vitest'
import {
  bootstrapCi,
  cohensKappa,
  countSetOverlap,
  exactSetMatchRate,
  f1FromCounts,
  isExactSetMatch,
  microF1,
  perGroupMetrics,
  quantile,
  type SetPair,
} from './metrics'

describe('countSetOverlap', () => {
  it('counts true positives, false positives and false negatives', () => {
    expect(countSetOverlap(['a', 'b', 'c'], ['b', 'c', 'd'])).toEqual({
      truePositives: 2,
      falsePositives: 1,
      falseNegatives: 1,
    })
  })

  it('ignores duplicates in either list', () => {
    expect(countSetOverlap(['a', 'a'], ['a', 'a', 'b'])).toEqual({ truePositives: 1, falsePositives: 1, falseNegatives: 0 })
  })
})

describe('microF1', () => {
  it('pools counts over items instead of averaging per-item F1', () => {
    const pairs: SetPair<string>[] = [
      { gold: ['a'], predicted: ['a'] }, // tp 1
      { gold: ['a', 'b', 'c', 'd'], predicted: [] }, // fn 4
    ]
    // Pooled: 2*1 / (2*1 + 0 + 4) = 1/3. Per-item average would be (1 + 0) / 2 = 0.5.
    expect(microF1(pairs)).toBeCloseTo(1 / 3, 10)
  })

  it('matches the textbook formula on a mixed example', () => {
    const pairs: SetPair<string>[] = [
      { gold: ['vegetables', 'fishSeafood'], predicted: ['vegetables'] },
      { gold: ['verySalty'], predicted: ['verySalty', 'processedMeat'] },
      { gold: [], predicted: [] },
    ]
    // tp 2, fp 1, fn 1 -> 4 / 6
    expect(microF1(pairs)).toBeCloseTo(2 / 3, 10)
  })

  it('is 1 when nothing is expected and nothing is predicted', () => {
    expect(microF1([{ gold: [], predicted: [] }])).toBe(1)
    expect(f1FromCounts({ truePositives: 0, falsePositives: 0, falseNegatives: 0 })).toBe(1)
  })

  it('is 0 when every prediction is wrong', () => {
    expect(microF1([{ gold: ['a'], predicted: ['b'] }])).toBe(0)
  })
})

describe('exact set match', () => {
  it('ignores order and requires the same members', () => {
    expect(isExactSetMatch(['a', 'b'], ['b', 'a'])).toBe(true)
    expect(isExactSetMatch(['a', 'b'], ['a'])).toBe(false)
    expect(isExactSetMatch(['a'], ['a', 'b'])).toBe(false)
    expect(isExactSetMatch([], [])).toBe(true)
  })

  it('reports the share of exact items', () => {
    const pairs: SetPair<string>[] = [
      { gold: ['a'], predicted: ['a'] },
      { gold: ['a', 'b'], predicted: ['a'] },
      { gold: [], predicted: [] },
      { gold: ['c'], predicted: ['d'] },
    ]
    expect(exactSetMatchRate(pairs)).toBe(0.5)
  })

  it('is null for an empty slice', () => {
    expect(exactSetMatchRate([])).toBeNull()
  })
})

describe('perGroupMetrics', () => {
  it('gives precision and recall per group, null when undefined', () => {
    const pairs: SetPair<string>[] = [
      { gold: ['a', 'b'], predicted: ['a'] },
      { gold: ['a'], predicted: ['a', 'c'] },
    ]
    const [a, b, c, d] = perGroupMetrics(pairs, ['a', 'b', 'c', 'd'])
    expect(a).toMatchObject({ support: 2, precision: 1, recall: 1 })
    expect(b).toMatchObject({ support: 1, precision: null, recall: 0 })
    expect(c).toMatchObject({ support: 0, precision: 0, recall: null })
    expect(d).toMatchObject({ support: 0, precision: null, recall: null })
  })
})

describe('quantile', () => {
  it('interpolates between ranks', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5)
    expect(quantile([10, 20, 30, 40, 50], 0.95)).toBeCloseTo(48, 10)
    expect(quantile([5], 0.95)).toBe(5)
    expect(quantile([], 0.5)).toBeNull()
  })
})

describe('bootstrapCi', () => {
  const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length
  const options = { iterations: 2000, confidence: 0.95, seed: 42 }

  it('returns the full-sample estimate and an interval around it', () => {
    const samples = Array.from({ length: 200 }, (_, index) => (index % 10 < 8 ? 1 : 0))
    const ci = bootstrapCi(samples, mean, options)
    expect(ci?.estimate).toBeCloseTo(0.8, 10)
    expect(ci?.lower).toBeLessThan(0.8)
    expect(ci?.upper).toBeGreaterThan(0.8)
    // Normal approximation: 0.8 +/- 1.96 * sqrt(0.16 / 200) = +/- 0.055
    expect(ci?.lower).toBeGreaterThan(0.73)
    expect(ci?.upper).toBeLessThan(0.87)
  })

  it('is reproducible for the same seed and changes with another seed', () => {
    const samples = Array.from({ length: 50 }, (_, index) => (index * 7) % 11)
    const first = bootstrapCi(samples, mean, options)
    const again = bootstrapCi(samples, mean, options)
    const other = bootstrapCi(samples, mean, { ...options, seed: 7 })
    expect(again).toEqual(first)
    expect(other?.lower).not.toBe(first?.lower)
  })

  it('collapses to a point when every sample is the same', () => {
    expect(bootstrapCi([1, 1, 1, 1], mean, options)).toMatchObject({ estimate: 1, lower: 1, upper: 1 })
  })

  it('narrows as the sample grows', () => {
    const make = (size: number): number[] => Array.from({ length: size }, (_, index) => (index % 4 === 0 ? 0 : 1))
    const small = bootstrapCi(make(40), mean, options)
    const large = bootstrapCi(make(400), mean, options)
    const width = (ci: typeof small): number => (ci ? ci.upper - ci.lower : 0)
    expect(width(large)).toBeLessThan(width(small))
  })

  it('works with micro-F1 as the statistic', () => {
    const pairs: SetPair<string>[] = Array.from({ length: 30 }, (_, index) =>
      index % 3 === 0 ? { gold: ['a', 'b'], predicted: ['a'] } : { gold: ['a'], predicted: ['a'] },
    )
    const ci = bootstrapCi(pairs, microF1, options)
    expect(ci?.estimate).toBeCloseTo(microF1(pairs), 10)
    expect(ci?.lower).toBeLessThanOrEqual(ci?.estimate ?? 0)
    expect(ci?.upper).toBeGreaterThanOrEqual(ci?.estimate ?? 1)
  })

  it('is null for no samples and rejects bad options', () => {
    expect(bootstrapCi([], mean, options)).toBeNull()
    expect(() => bootstrapCi([1], mean, { ...options, confidence: 1 })).toThrow(RangeError)
    expect(() => bootstrapCi([1], mean, { ...options, iterations: 0 })).toThrow(RangeError)
  })
})

describe('cohensKappa', () => {
  it('is 1 for perfect agreement with variation', () => {
    expect(cohensKappa([true, false, true, false], [true, false, true, false])).toBe(1)
  })

  it('matches a worked example', () => {
    // 50 items: both yes 20, A yes B no 5, A no B yes 10, both no 15.
    const raterA = [...Array<boolean>(20).fill(true), ...Array<boolean>(5).fill(true), ...Array<boolean>(10).fill(false), ...Array<boolean>(15).fill(false)]
    const raterB = [...Array<boolean>(20).fill(true), ...Array<boolean>(5).fill(false), ...Array<boolean>(10).fill(true), ...Array<boolean>(15).fill(false)]
    // po = 0.7, pe = 0.5*0.6 + 0.5*0.4 = 0.5, kappa = 0.4
    expect(cohensKappa(raterA, raterB)).toBeCloseTo(0.4, 10)
  })

  it('is null when kappa is undefined', () => {
    expect(cohensKappa([], [])).toBeNull()
    expect(cohensKappa([false, false], [false, false])).toBeNull()
  })

  it('rejects raters of different lengths', () => {
    expect(() => cohensKappa([true], [true, false])).toThrow(RangeError)
  })
})
