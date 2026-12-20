import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { az, en, ja } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { extractTextPatterns, listFlows, listSubflows } from './flows'
import { buildStringIndex, checkFlowPattern, expandIcu, leafStrings, normalizeFlowPattern } from './noBreakUnits'

// Hirao's #448 review: the strings put a no-break space (U+00A0) between a number and its short unit, and a Maestro
// `text:` must match it with `.` (Java's `\s` does not match U+00A0, and a plain space fails). #448 missed one line
// in scoreinfo-screen.yaml because nothing compared hand-typed flow text with the strings. This does, for every
// `text:` in every flow and subflow (the only key the flows use to match on-screen text or labels).
// Rule: docs/process/glossary.md, "No-break space after a number"; how to write it: docs/qa/e2e.md section 5.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const allFlows = [...listFlows(flowsDirectory), ...listSubflows(flowsDirectory)]
const strings = [...leafStrings('en', en), ...leafStrings('az', az), ...leafStrings('ja', ja)]
const index = buildStringIndex(strings)

// The units the glossary names (EN, AZ, JA). The check takes its unit list from the strings themselves; this list
// only makes sure that list has not shrunk (a unit that lost its no-break space would no longer be checked).
const glossaryUnits = [
  ...['points', 'ml', 'cm', 'kg', 'min', 'h', 'day', 'days', 'hour', 'hours', 'cigarette', 'cigarettes'],
  ...['bal', 'xal', 'gün', 'saat', 'dəq', 'sm', 'kq', 'addım', 'siqaret', 'içki', 'dəqiqə', 'aktiv', 'gecə', 'həftə'],
]

/** Each `text:` line of each flow, with its file and line number for the failure message. */
const flowTextLines = allFlows.flatMap((flow) =>
  flow.text.split('\n').flatMap((line, lineIndex) =>
    extractTextPatterns(line).map((pattern) => ({ where: `${flow.path.slice(packageRoot.length + 1)}:${lineIndex + 1}`, pattern })),
  ),
)

const problems = (pattern: string): string[] =>
  checkFlowPattern(pattern, index)
    .filter((hit) => hit.verdict !== 'ok')
    .map((hit) =>
      hit.verdict === 'noBreak'
        ? `"${hit.phrase}": the strings have a no-break space before "${hit.unit}" (${hit.keys.join(', ')}); write "." instead of the space`
        : `"${hit.phrase}": no string has this number and "${hit.unit}"; check the flow against the strings`,
    )

describe('no-break spaces in Maestro text (glossary, "No-break space after a number")', () => {
  it('takes every glossary unit from the strings', () => {
    expect(glossaryUnits.filter((unit) => !index.units.includes(unit))).toEqual([])
  })

  it('reads ICU plural and select options as separate texts', () => {
    expect(expandIcu('{count, plural, one {#\u00A0day} other {#\u00A0days}} left')).toEqual(['#\u00A0day left', '#\u00A0days left'])
    expect(normalizeFlowPattern('.*\\b\\d+ of 13 points\\b.*')).toBe('\u0000\u0000# of # points\u0000\u0000')
    expect(normalizeFlowPattern('6\\.5.hours')).toBe('#\u0000hours')
  })

  it('fails the line #448 missed in scoreinfo-screen.yaml, and passes it with "."', () => {
    expect(problems('Physical · 39 points')).toEqual([
      expect.stringContaining('"Physical · # points": the strings have a no-break space before "points" (en:scoreInfo.groupPoints)'),
    ])
    expect(problems('Physical · 39\\spoints')).toHaveLength(1)
    expect(problems('Physical · 39.points')).toEqual([])
  })

  it('fails a plain space before an Azerbaijani or English unit that only has the no-break form', () => {
    expect(problems('Pivə × 1\\. 500 ml · təxminən 2.içki')).toHaveLength(1)
    expect(problems('Pivə × 1\\. 500.ml · təxminən 2 içki')).toHaveLength(1)
    expect(problems('6\\.5 hours')).toHaveLength(1)
    expect(problems('7 saat 10 dəq')).toHaveLength(2)
  })

  it('fails the sleep value that #448 left with plain spaces (an assertNotVisible that could no longer fail)', () => {
    // area-health-off, privacy-delete-health-off and privacy-delete-health-on assert the Home sleep value is gone.
    // With "\d+ h \d+ min" they passed even while "7\u00A0h 10\u00A0min" was on screen.
    const shown = en.home.sleepValue.replace('{hours}', '7').replace('{minutes}', '10')
    expect(problems('.*\\d+ h \\d+ min.*')).toHaveLength(2)
    expect(/^(?:.*\d+ h \d+ min.*)$/s.test(shown)).toBe(false)
    expect(problems('.*\\d+.h \\d+.min.*')).toEqual([])
    expect(/^(?:.*\d+.h \d+.min.*)$/s.test(shown)).toBe(true)
  })

  it('keeps plain spaces that the strings really have (screen reader keys, running sentences, unchanged keys)', () => {
    expect(problems('.*Up to 8 points.*Research: Moderate.*')).toEqual([])
    expect(problems('.*\\b\\d+ of 13 points\\b.*')).toEqual([])
    expect(problems('Sleep is worth up to 8 of the 100 points in your score\\.')).toEqual([])
    expect(problems('.*Functional test \\(2 points\\): coming soon.*')).toEqual([])
  })

  it('finds no plain space before a no-break unit in any flow', () => {
    const found = flowTextLines.flatMap(({ where, pattern }) => problems(pattern).map((problem) => `${where} ${problem}`))
    expect(found).toEqual([])
  })

  it('reads the flows (guards against the scan silently finding nothing)', () => {
    expect(allFlows.length).toBeGreaterThan(80)
    expect(flowTextLines.length).toBeGreaterThan(400)
    expect(flowTextLines.some(({ pattern }) => pattern === 'Physical · 39.points')).toBe(true)
  })
})
