import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { healthWordingUncheckedKeys } from '../consts'
import { flattenKeys } from '../flattenKeys'
import { translations } from '../translations'
import { readHwUncheckedMarkers } from './hwUncheckedMarkers'

// Dr. Fatima's condition on #331 (14 Dec 2026): a preview or production build fails on any `HW-UNCHECKED` marker in
// az.ts or ja.ts. The gate (apps/mobile/release/healthWordingGate.ts) reads `healthWordingUncheckedKeys`; this test
// reads the files from disk and fails when the comments and that list disagree, so a marker can't be added (or a key
// cleared) without the list following.

const translatedLanguages = ['az', 'ja'] as const

const sourceOf = (language: (typeof translatedLanguages)[number]): string =>
  readFileSync(fileURLToPath(new URL(`../consts/${language}.ts`, import.meta.url)), 'utf8')

describe('HW-UNCHECKED markers in az.ts and ja.ts (release gate, #331)', () => {
  it.each(translatedLanguages)('%s: the reader sees exactly the keys the app loads', (language) => {
    expect(readHwUncheckedMarkers(sourceOf(language)).leafKeys.sort()).toEqual(flattenKeys(translations[language]).sort())
  })

  it.each(translatedLanguages)('%s: every marker sits on the line(s) above a key', (language) => {
    expect(readHwUncheckedMarkers(sourceOf(language)).strayMarkerLines).toEqual([])
  })

  it.each(translatedLanguages)('%s: every marked key is on healthWordingUncheckedKeys', (language) => {
    const { markedKeys } = readHwUncheckedMarkers(sourceOf(language))
    expect(markedKeys.filter((key) => !healthWordingUncheckedKeys[language].includes(key))).toEqual([])
  })

  it.each(translatedLanguages)('%s: every key on healthWordingUncheckedKeys is still marked (else take it off)', (language) => {
    const { markedKeys } = readHwUncheckedMarkers(sourceOf(language))
    expect(healthWordingUncheckedKeys[language].filter((key) => !markedKeys.includes(key))).toEqual([])
  })

  it.each(translatedLanguages)('%s: no key twice', (language) => {
    expect(new Set(healthWordingUncheckedKeys[language]).size).toBe(healthWordingUncheckedKeys[language].length)
  })
})

describe('how a marker maps to its key', () => {
  const fixture = [
    "export const az = {",
    "  focusDetail: {",
    "    // RF-14: draft from Seima.",
    "    // HW-UNCHECKED: waiting for Dr. Fatima's AZ check.",
    "    // Back-translation: ...",
    "    alcoholCaution:",
    "      'Hər gün... {count, plural, other {# gün}}',",
    "    saveError: 'Alınmadı.',",
    "  },",
    "  // HW-UNCHECKED: the whole group.",
    "  healthNumbers: {",
    "    step: 'Addım',",
    "    entry: { bp: { title: 'Təzyiq' } },",
    "  },",
    "  // HW checked by Dr. Fatima 14 Dec.",
    "  'quoted-key': 'x',",
    "}",
  ].join('\n')

  it('marks the key below the comment block, and every key in a marked group', () => {
    expect(readHwUncheckedMarkers(fixture).markedKeys).toEqual([
      'focusDetail.alcoholCaution',
      'healthNumbers.entry.bp.title',
      'healthNumbers.step',
    ])
  })

  it('"HW checked" is not the marker, and an unmarked key stays unmarked', () => {
    const { markedKeys, leafKeys } = readHwUncheckedMarkers(fixture)
    expect(leafKeys).toContain('quoted-key')
    expect(markedKeys).not.toContain('quoted-key')
    expect(markedKeys).not.toContain('focusDetail.saveError')
  })

  it('a marker after a value on the same line, or after the last key, is stray', () => {
    const source = [
      'export const ja = {',
      "  a: 'x', // HW-UNCHECKED",
      "  b: 'y',",
      '  // HW-UNCHECKED',
      '}',
    ].join('\n')
    const reading = readHwUncheckedMarkers(source)
    expect(reading.strayMarkerLines).toEqual([2, 4])
    expect(reading.markedKeys).toEqual([])
  })

  // Gunduz's review of #333: #331's intro prose above `healthNumbers:` mentioned the token mid-sentence and marked a
  // whole group. A mention is not a marker: it is stray, so the check fails and the prose gets reworded.
  it('a prose mention of the token inside a key\'s leading comment is stray, not a mark', () => {
    const source = [
      'export const az = {',
      '  // F7 drafts: these lines stay HW-UNCHECKED until the physician signs.',
      '  healthNumbers: {',
      "    step: 'Addım',",
      '  },',
      '  /* HW-UNCHECKED: block comment form. */',
      "  b: 'y',",
      '}',
    ].join('\n')
    const reading = readHwUncheckedMarkers(source)
    expect(reading.markedKeys).toEqual(['b'])
    expect(reading.strayMarkerLines).toEqual([2])
  })

  it('a marker inside a string value is stray, not a mark', () => {
    const reading = readHwUncheckedMarkers("export const az = {\n  a: 'HW-UNCHECKED',\n}")
    expect(reading.strayMarkerLines).toEqual([2])
  })
})
