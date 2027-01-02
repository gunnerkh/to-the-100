import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createMockAdapter, defaultMockOptions } from './adapters/mock'
import type { VendorAdapter } from './adapters/types'
import { VendorNotEnabledError, isComplianceVerified, vendorStubs } from './adapters/vendorStubs'
import { computeAgreement } from './agreement'
import { defaultEvaluationConfig } from './config'
import { GoldSetError, parseGoldSet, parseGoldSetJson, type GoldSet } from './goldSet'
import { renderMarkdownReport } from './report'
import { runEvaluation } from './runner'
import { toStandardDrinks } from './units'

const fixture = (name: string): string => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))
const sampleText = readFileSync(fixture('sample-gold-set.json'), 'utf8')
const sample = parseGoldSetJson(sampleText)
const config = { ...defaultEvaluationConfig, bootstrapIterations: 300 }
const priceTable = { mock: { currency: 'USD' as const, inputPerMillionTokens: 1, outputPerMillionTokens: 4, perImage: 0 } }

const oracleOf = (goldSet: GoldSet) => new Map(goldSet.items.map((item) => [item.id, item.gold]))

const perfectAdapter = (goldSet: GoldSet): VendorAdapter =>
  createMockAdapter({ ...defaultMockOptions, oracle: oracleOf(goldSet), missRate: 0, extraRate: 0, malformedRate: 0 })

const run = (adapter: VendorAdapter, goldSet: GoldSet = sample, overrides = {}) =>
  runEvaluation({ goldSet, adapter, config: { ...config, ...overrides }, priceTable, imageRoot: '/nonexistent', now: () => new Date('2026-11-28T00:00:00Z') })

describe('gold set', () => {
  it('loads the synthetic sample with three cuisines and double labels', () => {
    expect(sample.items).toHaveLength(30)
    expect(new Set(sample.items.map((item) => item.cuisine))).toEqual(new Set(['azerbaijani', 'japanese', 'international']))
    expect(sample.items.every((item) => item.labels.length === 2)).toBe(true)
  })

  it('loads the CSV form', () => {
    const csv = parseGoldSet(readFileSync(fixture('sample-gold-set.csv'), 'utf8'), 'fixtures/sample-gold-set.csv')
    expect(csv.name).toBe('sample-gold-set')
    expect(csv.items.map((item) => item.id)).toEqual(['az-0001', 'ja-0001', 'intl-0002', 'intl-0008'])
    expect(csv.items[0]?.dish).toBe('Plov with dried apricots, lamb')
    expect(csv.items[2]?.gold.drinks).toEqual([{ kind: 'sugaryDrink', volumeMl: 330 }])
  })

  it('refuses items without evaluation consent', () => {
    const broken = JSON.parse(sampleText) as { items: { consent: { evaluationUse: boolean } }[] }
    const [first] = broken.items
    if (first) first.consent.evaluationUse = false
    expect(() => parseGoldSetJson(JSON.stringify(broken))).toThrow(GoldSetError)
  })

  it('refuses bad ids, file names and unknown groups', () => {
    const broken = JSON.parse(sampleText) as { items: Record<string, unknown>[] }
    const [first, second, third] = broken.items
    if (first) first.id = 'plov-1'
    if (second) second.image = 'photos/IMG_0001.jpg'
    if (third) third.gold = { imageKind: 'meal', goodGroups: ['salad'], limitGroups: [], drinks: [] }
    try {
      parseGoldSetJson(JSON.stringify(broken))
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(GoldSetError)
      expect((error as GoldSetError).problems.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('requires the sugaryDrinks group when a sugary drink is labelled', () => {
    const broken = JSON.parse(sampleText) as { items: { gold: Record<string, unknown> }[] }
    const [first] = broken.items
    if (first) first.gold = { imageKind: 'meal', goodGroups: [], limitGroups: [], drinks: [{ kind: 'sugaryDrink', volumeMl: 300 }] }
    expect(() => parseGoldSetJson(JSON.stringify(broken))).toThrow(/sugaryDrinks/)
  })
})

describe('runEvaluation', () => {
  it('scores a perfect adapter at 1.0 and passes every cuisine', async () => {
    const result = await run(perfectAdapter(sample))
    expect(result.overall.foodGroupMicroF1?.estimate).toBe(1)
    expect(result.overall.exactSetMatchRate).toBe(1)
    expect(result.overall.schemaRejectRate).toBe(0)
    expect(result.passes).toBe(true)
    expect(result.verdicts.every((verdict) => verdict.belowMinimumItems)).toBe(true)
  })

  it('is deterministic for the default mock', async () => {
    const adapter = createMockAdapter({ ...defaultMockOptions, oracle: oracleOf(sample) })
    const first = await run(adapter)
    const second = await run(adapter)
    expect(second.overall).toEqual(first.overall)
  })

  it('counts rejected output as nothing found', async () => {
    const rejecting: VendorAdapter = {
      ...perfectAdapter(sample),
      id: 'mock',
      extract: async () => ({ raw: '{"mood":"happy"}', usage: { inputTokens: 1000, outputTokens: 10, images: 1 }, latencyMs: 100 }),
    }
    const result = await run(rejecting)
    expect(result.overall.schemaRejectRate).toBe(1)
    expect(result.overall.rejectReasons).toEqual({ forbiddenField: 30 })
    expect(result.overall.foodGroupMicroF1?.estimate).toBe(0)
    expect(result.passes).toBe(false)
  })

  it('records adapter failures without keeping the error text', async () => {
    const failing: VendorAdapter = {
      ...perfectAdapter(sample),
      extract: async () => {
        throw new Error('vendor said something sensitive')
      },
    }
    const result = await run(failing)
    expect(result.overall.adapterErrorRate).toBe(1)
    expect(JSON.stringify(result)).not.toContain('sensitive')
  })

  it('reports latency percentiles and cost per log', async () => {
    const fixed: VendorAdapter = {
      ...perfectAdapter(sample),
      extract: async ({ itemId }) => ({
        raw: JSON.stringify({ ...sample.items.find((item) => item.id === itemId)?.gold, confidence: 'high' }),
        usage: { inputTokens: 1_000_000, outputTokens: 250_000, images: 1 },
        latencyMs: 1000,
      }),
    }
    const result = await run(fixed)
    expect(result.overall.latencyP50Ms).toBe(1000)
    expect(result.overall.latencyP95Ms).toBe(1000)
    expect(result.overall.costPerLog).toBeCloseTo(2, 10)
  })

  it('fails a cuisine that is missing from the gold set', async () => {
    const onlyJapanese: GoldSet = { ...sample, items: sample.items.filter((item) => item.cuisine === 'japanese') }
    const result = await run(perfectAdapter(onlyJapanese), onlyJapanese)
    expect(result.verdicts.find((verdict) => verdict.cuisine === 'azerbaijani')).toMatchObject({ passes: false, reason: 'not in the gold set' })
    expect(result.passes).toBe(false)
  })

  it('uses a configurable pass bar and rule', async () => {
    const adapter = createMockAdapter({ ...defaultMockOptions, oracle: oracleOf(sample) })
    const lenient = await run(adapter, sample, { passBar: 0.1 })
    const strict = await run(adapter, sample, { passBar: 0.999 })
    expect(lenient.passes).toBe(true)
    expect(strict.passes).toBe(false)
    const byLowerBound = await run(adapter, sample, { passBar: 0.1, passRule: 'ciLowerBound' })
    expect(byLowerBound.verdicts[0]?.reason).toContain('CI lower bound')
  })

  it('renders a markdown report with the key sections', async () => {
    const result = await run(createMockAdapter({ ...defaultMockOptions, oracle: oracleOf(sample) }))
    const report = renderMarkdownReport(result, { goldSetPath: 'fixtures/sample-gold-set.json', goldSetSha256: 'abc', promptVersion: 'meal-photo-v2' })
    for (const heading of ['**Verdict:', '## Summary', '## Drinks', '## Tagged slices', '## Per-group precision and recall', '### japanese']) {
      expect(report).toContain(heading)
    }
    expect(report).toContain('Offline run (mock or fake vendor)')
  })
})

describe('vendor stubs', () => {
  it('never create a client and are not marked compliant', () => {
    for (const stub of vendorStubs) {
      expect(isComplianceVerified(stub.compliance)).toBe(false)
      expect(() => stub.create({ model: 'x', region: 'eu', apiKeyEnvVar: 'X', timeoutMs: 1 })).toThrow(VendorNotEnabledError)
    }
  })
})

describe('agreement', () => {
  it('computes kappa per group from the double labels', () => {
    const agreement = computeAgreement(sample)
    const japanese = agreement.find((entry) => entry.cuisine === 'japanese')
    expect(japanese?.doubleLabelledItems).toBe(10)
    expect(japanese?.exactSetAgreement).toBeCloseTo(0.8, 10)
    const vegetables = japanese?.groups.find((group) => group.group === 'vegetables')
    expect(vegetables?.kappa).toBe(1)
  })
})

describe('units', () => {
  it('converts drinks to standard drinks in code', () => {
    expect(toStandardDrinks('beer', 500)).toBeCloseTo(1.97, 2)
    expect(toStandardDrinks('wine', 150)).toBeCloseTo(1.42, 2)
    expect(toStandardDrinks('tea', 200)).toBe(0)
  })
})
