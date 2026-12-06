import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as publicApi from './index'

// The matcher reads nothing but its lists and sends nothing anywhere (architecture 7.5, section 5). The linter keeps
// other packages out; this keeps I/O, logging and analytics out of the shipped files.

const sourceDirectory = fileURLToPath(new URL('.', import.meta.url))

const shippedFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return entry.name === 'testData' ? [] : shippedFiles(path)
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [path] : []
  })

// Also every pattern of the app's old string check (apps/mobile release test, moved here in RF-01): any `Storage`,
// `setItem`, `track(` and `logEvent`.
const forbidden = [
  /console\./,
  /fetch\s*\(/,
  /XMLHttpRequest/,
  /WebSocket/,
  /Storage/,
  /setItem/,
  /SecureStore/,
  /analytics/i,
  /track\s*\(/,
  /logEvent/,
  /Sentry/,
  /import\s*\(/,
  /require\s*\(/,
]

describe('the shipped files', () => {
  const files = shippedFiles(sourceDirectory)

  it('there are some', () => {
    expect(files.length).toBeGreaterThan(5)
  })

  it.each(files.map((path) => [path.slice(sourceDirectory.length), path]))('%s has no I/O, logging or analytics call', (_name, path) => {
    const text = readFileSync(path, 'utf8')
    for (const pattern of forbidden) expect(text).not.toMatch(pattern)
  })

  it.each(files.map((path) => [path.slice(sourceDirectory.length), path]))('%s imports only files of this package', (_name, path) => {
    const imports = [...readFileSync(path, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((match) => match[1])
    for (const source of imports) expect(source).toMatch(/^\.\.?\//)
  })
})

describe('the public API', () => {
  it('exports only the function, the statuses, the release check and the review rows', () => {
    expect(Object.keys(publicApi).sort()).toEqual([
      'hasSelfHarmLanguage',
      'selfHarmListLanguages',
      'selfHarmListStatuses',
      'selfHarmListsNeedingNativeReview',
      'selfHarmListsReleaseProblem',
      'selfHarmRowsForReview',
    ])
  })

  it('answers only true or false', () => {
    expect(publicApi.hasSelfHarmLanguage('I want to kill myself')).toBe(true)
    expect(publicApi.hasSelfHarmLanguage('Had soup')).toBe(false)
  })
})
