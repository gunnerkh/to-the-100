import type { TranslationTree } from '@tothe100/core-i18n'

/**
 * Maestro `text:` values against the app's no-break spaces (docs/process/glossary.md, "No-break space after a
 * number"). Visible text puts U+00A0 between a number and its short unit ("39\u00A0points", "{count}\u00A0gün").
 * Maestro reads `text:` as a Java regex, where a literal space and `\s` both fail to match U+00A0, so a flow must
 * write `.` there (`'39.points'`). The check below compares each hand-typed flow text with the real strings instead
 * of guessing: a plain space is fine where some string really has one (screen reader `*A11y` keys, running
 * sentences, keys that were never changed), and fails where the strings only have the no-break form.
 */

const noBreakSpace = '\u00A0'
/** Stands for any number in both the strings and the flow text: a placeholder, an ICU `#`, digits or `\d+`. */
const numberMark = '#'
/** Marks a place in a flow pattern that is not plain text (`.*`, a group, a class): phrases never cross it. */
const breakMark = '\u0000'

export type StringEntry = { language: string; key: string; value: string }

/** Every leaf string of a translation tree, with its dot key. */
export const leafStrings = (language: string, tree: TranslationTree, prefix = ''): StringEntry[] =>
  Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? [{ language, key: path, value }] : leafStrings(language, value, path)
  })

const icuStart = /\{\s*\w+\s*,\s*(?:plural|select|selectordinal)\s*,/

/** Reads one balanced `{...}` starting at `open`; returns its inner text and the index after the closing brace. */
const readBraced = (text: string, open: number): { inner: string; end: number } | undefined => {
  let depth = 0
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1
    if (text[index] === '}') {
      depth -= 1
      if (depth === 0) return { inner: text.slice(open + 1, index), end: index + 1 }
    }
  }
  return undefined
}

/**
 * The plain texts an ICU message can show: each `plural` / `select` is replaced by each of its options in turn
 * ("{count, plural, one {#\u00A0day} other {#\u00A0days}}" gives "#\u00A0day" and "#\u00A0days").
 */
export const expandIcu = (value: string): string[] => {
  const start = icuStart.exec(value)
  if (!start) return [value]
  const whole = readBraced(value, start.index)
  if (!whole) return [value]
  const options: string[] = []
  let rest = value.slice(start.index + start[0].length, whole.end - 1)
  for (;;) {
    const open = rest.indexOf('{')
    if (open < 0) break
    const option = readBraced(rest, open)
    if (!option) break
    options.push(option.inner)
    rest = rest.slice(option.end)
  }
  const before = value.slice(0, start.index)
  const after = value.slice(whole.end)
  return options.flatMap((option) => expandIcu(`${before}${option}${after}`))
}

/** A string with every number written as `#`: placeholders, the ICU `#` and digits (with a decimal part). */
export const normalizeString = (value: string): string =>
  value.replace(/\{\s*[A-Za-z_]\w*\s*\}/g, numberMark).replace(/\d+(?:[.,]\d+)?/g, numberMark)

/**
 * A Maestro `text:` pattern as plain text: escapes become their character, `\d` (or `[0-9]`) with a quantifier
 * becomes `#`, `\s` becomes a space (it never matches U+00A0, so it counts as a plain space), `\b` goes, and any
 * other regex syntax becomes a break that phrases do not cross.
 */
export const normalizeFlowPattern = (pattern: string): string => {
  let out = ''
  let index = 0
  const quantifier = /^(?:[+*?]|\{\d+(?:,\d*)?\})\??/
  while (index < pattern.length) {
    const rest = pattern.slice(index)
    const digitEscape = /^\\d/.exec(rest) ?? /^\[(?:0-9|\\d)\]/.exec(rest)
    if (digitEscape) {
      index += digitEscape[0].length
      index += quantifier.exec(pattern.slice(index))?.[0].length ?? 0
      out += numberMark
      continue
    }
    if (rest.startsWith('\\s')) {
      index += 2
      index += quantifier.exec(pattern.slice(index))?.[0].length ?? 0
      out += ' '
      continue
    }
    if (rest.startsWith('\\b') || rest.startsWith('\\B')) {
      index += 2
      continue
    }
    const char = pattern[index] ?? ''
    if (char === '\\') {
      const next = pattern[index + 1] ?? ''
      out += /[A-Za-z0-9]/.test(next) ? breakMark : next
      index += 2
      continue
    }
    out += '.*+?()[]{}|^$'.includes(char) ? breakMark : char
    index += 1
  }
  return out.replace(/\d+(?:[.,]\d+)?/g, numberMark)
}

/** The words the strings keep after a number with a no-break space: the units the check looks for. */
export const noBreakUnits = (entries: readonly StringEntry[]): string[] => {
  const units = new Set<string>()
  for (const entry of entries) {
    for (const variant of expandIcu(entry.value)) {
      for (const match of normalizeString(variant).matchAll(/#\u00A0([\p{L}]+)/gu)) units.add(match[1] ?? '')
    }
  }
  return [...units].sort()
}

export type StringIndex = { units: string[]; variants: { language: string; key: string; text: string }[] }

export const buildStringIndex = (entries: readonly StringEntry[]): StringIndex => ({
  units: noBreakUnits(entries),
  variants: entries.flatMap((entry) =>
    expandIcu(entry.value).map((variant) => ({ language: entry.language, key: entry.key, text: normalizeString(variant) })),
  ),
})

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const phraseRegex = (left: string, right: string, hitSpace: string, otherSpaces: string): RegExp => {
  const part = (text: string): string => text.split(' ').map(escapeRegex).join(otherSpaces)
  return new RegExp(`(?<![\\p{L}\\p{N}])${part(left)}${hitSpace}${part(right)}(?![\\p{L}\\p{N}])`, 'u')
}

export type NoBreakHit = {
  /** The phrase from the flow, as plain text (`#` for a number), for example "· # points". */
  phrase: string
  unit: string
  /** `ok`: a string has the phrase with a plain space. `noBreak`: the strings have it only with U+00A0. */
  verdict: 'ok' | 'noBreak' | 'notFound'
  /** The keys (`language:key`) that decided the verdict. */
  keys: string[]
}

/**
 * Every place in a `text:` pattern where a number is followed by a plain space (or `\s`) and a no-break unit,
 * with what the real strings say about it. The widest phrase around it that some string contains decides: a plain
 * space in a string makes it `ok` only when the phrase has a word (letters) besides the number and unit; otherwise a
 * no-break form makes it `noBreak` (write `.`, which matches both spaces).
 */
export const checkFlowPattern = (pattern: string, index: StringIndex): NoBreakHit[] => {
  if (index.units.length === 0) return []
  const units = [...index.units].sort((a, b) => b.length - a.length).map(escapeRegex)
  const normalized = normalizeFlowPattern(pattern)
  const hitRegex = new RegExp(`#( )(${units.join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  return [...normalized.matchAll(hitRegex)].map((match) => {
    const unit = match[2] ?? ''
    const start = match.index ?? 0
    const segmentStart = normalized.lastIndexOf(breakMark, start) + 1
    const segmentEndRaw = normalized.indexOf(breakMark, start)
    const segmentEnd = segmentEndRaw < 0 ? normalized.length : segmentEndRaw
    const beforeParts = normalized.slice(segmentStart, start).split(' ')
    const afterParts = normalized.slice(start + 2 + unit.length, segmentEnd).split(' ')
    const attachedLeft = beforeParts.pop() ?? ''
    const attachedRight = afterParts.shift() ?? ''
    const leftWords = beforeParts.filter((word) => word.length > 0).slice(-3)
    const rightWords = afterParts.filter((word) => word.length > 0).slice(0, 2)
    const fullPhrase = [...leftWords, `${attachedLeft}# ${unit}${attachedRight}`, ...rightWords].join(' ')

    const contexts: { left: string; right: string; hasWord: boolean }[] = []
    const hasLetter = (words: string[]): boolean => words.some((word) => /\p{L}/u.test(word))
    for (let total = leftWords.length + rightWords.length; total >= 0; total -= 1) {
      for (let l = Math.min(total, leftWords.length); l >= 0; l -= 1) {
        const r = total - l
        if (r > rightWords.length) continue
        const left = leftWords.slice(leftWords.length - l)
        const right = rightWords.slice(0, r)
        contexts.push({
          left: [...left, `${attachedLeft}#`].join(' '),
          right: [`${unit}${attachedRight}`, ...right].join(' '),
          hasWord: hasLetter([...left, ...right]),
        })
      }
    }
    // Last resort: the number and unit alone, without punctuation stuck to them.
    contexts.push({ left: '#', right: unit, hasWord: false })

    // A plain space counts only with a word of context (letters) from the flow: "# ml ·" with a plain space is in an
    // example sentence (`checkIn.drinks.oneDrinkExamples`), which says nothing about "500 ml · about 2 drinks".
    // The widest width that has a plain-space match with such a word, or a no-break match, decides; if none does,
    // a plain match without a word of context is enough.
    type Group = { plain: string[]; weakPlain: string[]; noBreak: string[] }
    const groups = new Map<number, Group>()
    for (const context of contexts) {
      const width = context.left.split(' ').length + context.right.split(' ').length
      const group = groups.get(width) ?? { plain: [], weakPlain: [], noBreak: [] }
      groups.set(width, group)
      const plain = phraseRegex(context.left, context.right, ' ', ' ')
      const noBreak = phraseRegex(context.left, context.right, noBreakSpace, `[ ${noBreakSpace}]`)
      for (const variant of index.variants) {
        const label = `${variant.language}:${variant.key}`
        if (plain.test(variant.text)) (context.hasWord ? group.plain : group.weakPlain).push(label)
        else if (noBreak.test(variant.text)) group.noBreak.push(label)
      }
    }
    const unique = (keys: string[]): string[] => [...new Set(keys)]
    const ordered = [...groups.entries()].sort(([a], [b]) => b - a).map(([, group]) => group)
    const deciding = ordered.find((group) => group.plain.length > 0 || group.noBreak.length > 0)
    const weakPlain = unique(ordered.flatMap((group) => group.weakPlain))
    const verdict: NoBreakHit['verdict'] = deciding
      ? deciding.plain.length > 0
        ? 'ok'
        : 'noBreak'
      : weakPlain.length > 0
        ? 'ok'
        : 'notFound'
    const keys = deciding ? unique(verdict === 'ok' ? deciding.plain : deciding.noBreak) : weakPlain
    return { phrase: fullPhrase, unit, verdict, keys }
  })
}
