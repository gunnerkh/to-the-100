import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as scoringPackage from '../index'
import { currentScoringConfig, previousScoringConfigOf, scoringConfigHistory, scoringConfigV1, type ScoringConfig } from './scoringConfig'

// Callers that mean "whatever config is current" read `currentScoringConfig`, so shipping v2 changes one line
// (architecture 6). Shipped code that names `scoringConfigV1` would stay on v1 after the switch, so only the file
// that defines the configs and the package index may name one. Tests may pin v1 values on purpose;
// `calculateScore.test.ts` checks that a default score records the current version.

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url))

// Where the numbered configs are defined and exported.
const allowed = new Set(['packages/core-scoring/src/consts/scoringConfig.ts', 'packages/core-scoring/src/index.ts'])

const skippedDirectories = new Set(['node_modules', 'android', 'ios', 'dist', 'build'])

const isShippedSource = (name: string): boolean => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)

const shippedFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.') || skippedDirectories.has(entry.name)) return []
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return shippedFiles(path)
    return isShippedSource(entry.name) ? [relative(repoRoot, path)] : []
  })

const namesNumberedConfig = (path: string): boolean => /\bscoringConfigV\d+\b/.test(readFileSync(join(repoRoot, path), 'utf8'))

describe('currentScoringConfig', () => {
  it('is exported from the package', () => {
    expect(scoringPackage.currentScoringConfig).toBe(currentScoringConfig)
  })

  it('is v1 today', () => {
    expect(currentScoringConfig).toBe(scoringConfigV1)
  })

  it('is the only scoring config shipped code names', () => {
    const files = ['apps', 'packages'].flatMap((top) => shippedFiles(join(repoRoot, top)))
    expect(files.length).toBeGreaterThan(100)
    expect(files.filter((path) => !allowed.has(path) && namesNumberedConfig(path))).toEqual([])
  })
})

// Score display rules row 6 ("Scoring updated") compares today's score under the current config with the previous one
// (Hirao, #423 review, answer 1), so every shipped version stays in the history, in order.
describe('scoringConfigHistory', () => {
  it('ends with the current config, versions unique and released in order', () => {
    expect(scoringConfigHistory.at(-1)).toBe(currentScoringConfig)
    expect(new Set(scoringConfigHistory.map((config) => config.version)).size).toBe(scoringConfigHistory.length)
    const released = scoringConfigHistory.map((config) => config.releasedOn)
    expect([...released].sort()).toEqual(released)
  })

  it('has no version before v1, so row 6 cannot show yet', () => {
    expect(previousScoringConfigOf(scoringConfigV1)).toBeNull()
  })

  it('finds the version shipped just before', () => {
    const v2: ScoringConfig = { ...scoringConfigV1, version: 'v2', releasedOn: '2027-03-01' }
    const v3: ScoringConfig = { ...scoringConfigV1, version: 'v3', releasedOn: '2027-06-01' }
    const history = [scoringConfigV1, v2, v3]
    expect(previousScoringConfigOf(v3, history)).toBe(v2)
    expect(previousScoringConfigOf(v2, history)).toBe(scoringConfigV1)
    expect(previousScoringConfigOf({ ...v3, version: 'v9' }, history)).toBeNull()
  })
})
