import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createFakeAdapter } from '@tothe100/core-ai-extraction'
import { afterAll, describe, expect, it } from 'vitest'
import { createCoreBridgeAdapter, createCoreFakeEvalAdapter, legacyToItemsRaw } from './adapters/coreBridge'
import { createMockAdapter, defaultMockOptions } from './adapters/mock'
import { defaultEvaluationConfig } from './config'
import { parseGoldSetJson } from './goldSet'
import { renderMarkdownReport } from './report'
import { runEvaluation } from './runner'
import { validateExtraction } from './schema'
import { realVendorInstructions } from './vendorSetup'

const sample = parseGoldSetJson(readFileSync(fileURLToPath(new URL('../fixtures/sample-gold-set.json', import.meta.url)), 'utf8'))
const oracle = new Map(sample.items.map((item) => [item.id, item.gold]))
const config = { ...defaultEvaluationConfig, bootstrapIterations: 300, minItemsPerCuisine: 1 }

const folders: string[] = []
afterAll(async () => {
  await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })))
})

describe('core-fake adapter (offline, through the ai-extract schema)', () => {
  it('runs the whole sample end to end and scores micro-F1 per cuisine with an interval', async () => {
    const adapter = createCoreFakeEvalAdapter(createMockAdapter({ ...defaultMockOptions, oracle, malformedRate: 0.3 }))
    const result = await runEvaluation({ goldSet: sample, adapter, config, priceTable: {}, imageRoot: '/nonexistent' })
    expect(result.verdicts.map((verdict) => verdict.cuisine)).toEqual(['azerbaijani', 'japanese', 'international'])
    for (const summary of result.byCuisine) {
      const interval = summary.foodGroupMicroF1
      expect(interval).not.toBeNull()
      expect(interval?.lower).toBeLessThanOrEqual(interval?.estimate ?? 0)
      expect(interval?.upper).toBeGreaterThanOrEqual(interval?.estimate ?? 1)
    }
    expect(result.items.some((item) => item.status === 'rejected')).toBe(true)
    const report = renderMarkdownReport(result, { goldSetPath: 'sample', goldSetSha256: 'x', promptVersion: 'meal-photo-items-v1' })
    expect(report).toContain('Offline run')
  })

  it('a perfect fake scores 1.0 on every cuisine', async () => {
    const adapter = createCoreFakeEvalAdapter(createMockAdapter({ ...defaultMockOptions, oracle, missRate: 0, extraRate: 0, malformedRate: 0 }))
    const result = await runEvaluation({ goldSet: sample, adapter, config, priceTable: {}, imageRoot: '/nonexistent' })
    expect(result.passes).toBe(true)
    expect(result.byCuisine.every((summary) => summary.foodGroupMicroF1?.estimate === 1)).toBe(true)
  })

  it('converts photo-level answers to items and back', () => {
    const raw = legacyToItemsRaw(JSON.stringify({ imageKind: 'meal', goodGroups: ['vegetables'], limitGroups: ['verySalty'], drinks: [{ kind: 'tea', volumeMl: 200 }], confidence: 'high' }))
    expect(JSON.parse(raw).items).toHaveLength(3)
    expect(legacyToItemsRaw('not json')).toBe('not json')
  })
})

describe('core bridge with photo files', () => {
  it('reads the photo, sends it through the core adapter and scores the union of items', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'ai-eval-'))
    folders.push(folder)
    await mkdir(join(folder, 'az'))
    await writeFile(join(folder, 'az', 'a.jpg'), Buffer.from('fake jpeg bytes'))
    const core = createFakeAdapter(() => ({
      raw: JSON.stringify({
        imageKind: 'meal',
        items: [
          { section: 'food', name: 'Dolma', goodGroups: ['vegetables'], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.8 },
          { section: 'food', name: 'Faint', goodGroups: ['fruit'], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.1 },
        ],
      }),
    }))
    const adapter = createCoreBridgeAdapter(core)
    const response = await adapter.extract({ itemId: 'az-1', imagePath: join(folder, 'az', 'a.jpg'), cuisine: 'azerbaijani' })
    const validation = validateExtraction(response.raw)
    expect(validation.ok && validation.value.goodGroups).toEqual(['vegetables'])
    expect(core.calls[0]?.media?.base64).toBe(Buffer.from('fake jpeg bytes').toString('base64'))
    expect(core.calls[0]?.systemPrompt).toContain('Azerbaijani')
  })

  it('passes the item-level reject reason to the runner', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'ai-eval-'))
    folders.push(folder)
    await writeFile(join(folder, 'b.png'), Buffer.from('png'))
    const adapter = createCoreBridgeAdapter(createFakeAdapter(() => ({ raw: '{"imageKind":"meal","items":[],"advice":"eat more fish"}' })))
    const response = await adapter.extract({ itemId: 'x', imagePath: join(folder, 'b.png'), cuisine: 'international' })
    expect(response.rejectReason).toBe('forbiddenField')
  })

  it('prints setup instructions that name the env vars and never a key', () => {
    const text = realVendorInstructions('missing GOOGLE_VERTEX_PROJECT_ID')
    expect(text).toContain('GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON')
    expect(text).toContain('missing GOOGLE_VERTEX_PROJECT_ID')
    expect(text).toContain('toVerify')
  })
})
