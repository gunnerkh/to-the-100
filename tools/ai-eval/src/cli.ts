import { createHash } from 'node:crypto'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { selectVendor, vertexAdapterId } from '@tothe100/core-ai-extraction'
import { corePromptVersion, createCoreBridgeAdapter, createCoreFakeEvalAdapter } from './adapters/coreBridge'
import { createMockAdapter, defaultMockOptions } from './adapters/mock'
import type { VendorAdapter } from './adapters/types'
import { isComplianceVerified, vendorStubs } from './adapters/vendorStubs'
import { computeAgreement, renderAgreementReport } from './agreement'
import { defaultEvaluationConfig, type EvaluationConfig, type PassRule } from './config'
import { parsePriceTable, type PriceTable } from './cost'
import { parseGoldSet, type GoldSet } from './goldSet'
import { promptVersion } from './prompt'
import { renderMarkdownReport } from './report'
import { runEvaluation } from './runner'
import { realVendorInstructions } from './vendorSetup'

const usage = `Usage:
  tsx src/cli.ts run --gold <file.json|file.csv> [--adapter mock] [--prices <file>] [--out <dir>]
                     [--images <dir>] [--pass-bar 0.85] [--pass-rule pointEstimate|ciLowerBound]
                     [--min-items 200] [--bootstrap 2000] [--seed N] [--concurrency 1] [--strict]
  tsx src/cli.ts agreement --gold <file.json>

Adapters: mock, core-fake (offline, through the ai-extract schema), ${vertexAdapterId} (real; needs keys),
  ${vendorStubs.map((stub) => stub.id).join(', ')} (stubs that refuse to run).`

const parseNumber = (value: string | undefined, fallback: number, name: string): number => {
  if (value === undefined) return fallback
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) throw new Error(`--${name} must be a number`)
  return parsed
}

const parsePassRule = (value: string | undefined): PassRule => {
  if (value === undefined) return defaultEvaluationConfig.passRule
  if (value === 'pointEstimate' || value === 'ciLowerBound') return value
  throw new Error('--pass-rule must be pointEstimate or ciLowerBound')
}

const loadGoldSet = async (path: string): Promise<{ goldSet: GoldSet; sha256: string }> => {
  const text = await readFile(path, 'utf8')
  return { goldSet: parseGoldSet(text, path), sha256: createHash('sha256').update(text).digest('hex') }
}

class VendorSetupError extends Error {}

const buildAdapter = (adapterId: string, goldSet: GoldSet, seed: number): VendorAdapter => {
  const oracle = new Map(goldSet.items.map((item) => [item.id, item.gold]))
  if (adapterId === 'mock') return createMockAdapter({ ...defaultMockOptions, seed, oracle })
  if (adapterId === 'core-fake') return createCoreFakeEvalAdapter(createMockAdapter({ ...defaultMockOptions, seed, oracle }))
  if (adapterId === vertexAdapterId) {
    // Keys come only from the environment (tools/ai-eval/.env, git-ignored); never from flags.
    const selection = selectVendor((name) => (name === 'AI_VENDOR' ? vertexAdapterId : process.env[name]))
    if (!selection.ok) throw new VendorSetupError(selection.detail)
    return createCoreBridgeAdapter(selection.adapter)
  }
  const stub = vendorStubs.find((candidate) => candidate.id === adapterId)
  if (!stub) throw new Error(`Unknown adapter "${adapterId}".\n\n${usage}`)
  if (!isComplianceVerified(stub.compliance)) {
    throw new Error(`Adapter "${adapterId}" has unverified compliance items; see compliance doc section 5.`)
  }
  return stub.create({ model: 'unset', region: stub.candidateRegions[0] ?? 'unset', apiKeyEnvVar: 'UNSET', timeoutMs: 30_000 })
}

const runCommand = async (values: Record<string, string | boolean | undefined>): Promise<number> => {
  const text = (key: string): string | undefined => {
    const value = values[key]
    return typeof value === 'string' ? value : undefined
  }
  const goldPath = text('gold')
  if (!goldPath) throw new Error(`--gold is required.\n\n${usage}`)
  const config: EvaluationConfig = {
    ...defaultEvaluationConfig,
    passBar: parseNumber(text('pass-bar'), defaultEvaluationConfig.passBar, 'pass-bar'),
    passRule: parsePassRule(text('pass-rule')),
    minItemsPerCuisine: parseNumber(text('min-items'), defaultEvaluationConfig.minItemsPerCuisine, 'min-items'),
    bootstrapIterations: parseNumber(text('bootstrap'), defaultEvaluationConfig.bootstrapIterations, 'bootstrap'),
    seed: parseNumber(text('seed'), defaultEvaluationConfig.seed, 'seed'),
    concurrency: parseNumber(text('concurrency'), defaultEvaluationConfig.concurrency, 'concurrency'),
  }
  const resolvedGold = resolve(goldPath)
  const { goldSet, sha256 } = await loadGoldSet(resolvedGold)
  const pricesPath = text('prices')
  const priceTable: PriceTable = pricesPath ? parsePriceTable(await readFile(resolve(pricesPath), 'utf8')) : {}
  const adapterId = text('adapter') ?? 'mock'
  let adapter: VendorAdapter
  try {
    adapter = buildAdapter(adapterId, goldSet, config.seed)
  } catch (error) {
    if (error instanceof VendorSetupError) {
      process.stderr.write(realVendorInstructions(error.message))
      return 2
    }
    throw error
  }
  const imageRoot = resolve(text('images') ?? 'images')
  if (!adapter.isOffline) {
    // Every photo must be on disk before the first paid call.
    const missing: string[] = []
    for (const item of goldSet.items) {
      await access(join(imageRoot, item.image)).catch(() => missing.push(item.image))
    }
    if (missing.length > 0) {
      process.stderr.write(`${missing.length} photo(s) missing under ${imageRoot}, for example ${missing.slice(0, 3).join(', ')}\n`)
      return 2
    }
  }

  const result = await runEvaluation({
    goldSet,
    adapter,
    config,
    priceTable,
    imageRoot,
  })
  const usedPromptVersion = adapterId === 'mock' ? promptVersion : corePromptVersion
  const report = renderMarkdownReport(result, { goldSetPath: goldPath, goldSetSha256: sha256, promptVersion: usedPromptVersion })

  const outDir = resolve(text('out') ?? 'reports')
  await mkdir(outDir, { recursive: true })
  const stamp = result.startedAt.replace(/[:.]/g, '-')
  const baseName = `${stamp}-${adapter.id}`
  await writeFile(join(outDir, `${baseName}.md`), report, 'utf8')
  await writeFile(join(outDir, `${baseName}.json`), JSON.stringify(result, null, 2), 'utf8')

  process.stdout.write(`${report}\n\nWrote ${join(outDir, `${baseName}.md`)} and .json\n`)
  if (adapter.isOffline) process.stdout.write(realVendorInstructions())
  return values.strict === true && !result.passes ? 1 : 0
}

const agreementCommand = async (values: Record<string, string | boolean | undefined>): Promise<number> => {
  const goldPath = values.gold
  if (typeof goldPath !== 'string') throw new Error(`--gold is required.\n\n${usage}`)
  const { goldSet } = await loadGoldSet(resolve(goldPath))
  process.stdout.write(`${renderAgreementReport(computeAgreement(goldSet))}\n`)
  return 0
}

const main = async (): Promise<number> => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      gold: { type: 'string' },
      adapter: { type: 'string' },
      prices: { type: 'string' },
      out: { type: 'string' },
      images: { type: 'string' },
      'pass-bar': { type: 'string' },
      'pass-rule': { type: 'string' },
      'min-items': { type: 'string' },
      bootstrap: { type: 'string' },
      seed: { type: 'string' },
      concurrency: { type: 'string' },
      strict: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  })
  const [command] = positionals
  if (values.help || !command) {
    process.stdout.write(`${usage}\n`)
    return 0
  }
  if (command === 'run') return runCommand(values)
  if (command === 'agreement') return agreementCommand(values)
  throw new Error(`Unknown command "${command}".\n\n${usage}`)
}

main()
  .then((code) => {
    process.exitCode = code
  })
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  })
