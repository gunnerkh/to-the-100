import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as scoringPackage from '../index'
import { currentScoringConfig, scoringConfigV1 } from './scoringConfig'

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
