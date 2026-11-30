import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { isValidTestId } from './testIds'

// Reads the test IDs the mobile app really sets, straight from apps/mobile/src, so a flow that selects an ID
// the app doesn't have fails in `pnpm test` instead of on a simulator. The ways an ID appears there:
//   - a quoted literal: testID="home.today", testID: 'checkIn.drinks.answer.none', or a value in a lookup table
//     (`loading: 'home.score.state.loading'`). Translation keys look the same, so a literal that is also a
//     translation key only counts on a line that mentions testID.
//   - a template with a fixed start, on a testID line: `home.area.${pillar.id}`, `needHelp.line.${index}`, also
//     inside the last segment: `weeklyReview.focus.idea${index}`
//   - a placeholder that picks one of two quoted words, `${direction === 1 ? 'increase' : 'decrease'}`: read as
//     both words (Stepper's `${testID}.increase` and `${testID}.decrease`)
//   - a template that adds a segment to a component's own ID: `${testID}.call` (any known ID plus `.call`)
//   - a prefix for a component that adds the last segment: testIDPrefix="checkIn.mood.answer"

export type AppTestIds = {
  literals: ReadonlySet<string>
  templates: readonly RegExp[]
  // `.call`, `.clear`, `.increase`: added by a component to the ID it was given.
  suffixes: ReadonlySet<string>
  prefixes: ReadonlySet<string>
  // `${base}.option.${option.id}`: a component that takes its ID start from a variable (FoodCard: 'checkIn.food'
  // or 'weeklyReview.otherDays.open.food'). Matches when the part before the ending is a literal ID start.
  tails: readonly RegExp[]
}

const isSourceFile = (name: string): boolean => /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)

const sourceFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return isSourceFile(name) ? [path] : []
  })

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const placeholder = /\$\{[^}]*\}/

/**
 * A template such as `needHelp.line.${index}` as a regular expression (one segment per placeholder). The fixed start
 * may also end inside a segment (`weeklyReview.focus.idea${index}`): then the placeholder finishes that segment.
 */
export const templateToRegExp = (template: string): RegExp | null => {
  const parts = template.split(placeholder)
  const start = parts[0] ?? ''
  if (parts.length < 2) return null
  // The fixed start must be a feature and at least one more segment.
  const idStart = start.endsWith('.') ? start.slice(0, -1) : start
  if (!isValidTestId(idStart)) return null
  return new RegExp(`^${parts.map(escapeRegExp).join('[a-zA-Z0-9]+')}$`)
}

/** `${on ? 'increase' : 'decrease'}` placeholders as each quoted word: one template per combination. */
export const expandTernaries = (template: string): string[] => {
  const match = /\$\{[^}?]*\?\s*'([a-zA-Z0-9]+)'\s*:\s*'([a-zA-Z0-9]+)'\s*\}/.exec(template)
  if (!match) return [template]
  const [whole, first = '', second = ''] = match
  return [first, second].flatMap((word) => expandTernaries(template.replace(whole, word)))
}

/** `${base}.option.${option.id}` gives /\.option\.[a-zA-Z0-9]+$/; anything else gives null. */
export const templateTail = (template: string): RegExp | null => {
  const parts = template.split(placeholder)
  if (parts[0] !== '' || parts.length < 2) return null
  const rest = parts.slice(1)
  // Needs a fixed word after the variable start (`${base}.option.…`), so `${a}.${b}` doesn't match everything.
  if (!/^\.[a-zA-Z0-9]+/.test(rest[0] ?? '')) return null
  return new RegExp(`${rest.map(escapeRegExp).join('[a-zA-Z0-9]+')}$`)
}

/** `${testID}.call` gives `.call`; anything else gives null. */
export const templateSuffix = (template: string): string | null => /^\$\{[^}]*\}((?:\.[a-zA-Z0-9]+)+)$/.exec(template)?.[1] ?? null

// testID, but also props named after it: backTestID="snap.edit.back", testIDPrefix.
const mentionsTestId = (line: string): boolean => /[tT]est[iI][dD]/.test(line)

export const readAppTestIds = (sourceDirectory: string, translationKeys: ReadonlySet<string>): AppTestIds => {
  const lines = sourceFiles(sourceDirectory).flatMap((path) => readFileSync(path, 'utf8').split('\n'))
  const literals = new Set<string>()
  const templates: RegExp[] = []
  const suffixes = new Set<string>()
  const prefixes = new Set<string>()
  const tails: RegExp[] = []
  for (const line of lines) {
    for (const match of line.matchAll(/["']([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)["']/g)) {
      const value = match[1] ?? ''
      if (isValidTestId(value) && (!translationKeys.has(value) || mentionsTestId(line))) literals.add(value)
    }
    if (!mentionsTestId(line)) continue
    for (const match of line.matchAll(/`([^`]*\$\{[^`]*)`/g)) {
      for (const template of expandTernaries(match[1] ?? '')) {
        if (!placeholder.test(template)) {
          if (isValidTestId(template)) literals.add(template)
          continue
        }
        const pattern = templateToRegExp(template)
        if (pattern) templates.push(pattern)
        const suffix = templateSuffix(template)
        if (suffix) suffixes.add(suffix)
        const tail = templateTail(template)
        if (tail) tails.push(tail)
      }
    }
    for (const match of line.matchAll(/testIDPrefix[=:]\s*["']([^"']+)["']/g)) prefixes.add(match[1] ?? '')
  }
  return { literals, templates, suffixes, prefixes, tails }
}

const isDirectId = (ids: AppTestIds, testId: string): boolean => {
  if (ids.literals.has(testId)) return true
  if (ids.templates.some((pattern) => pattern.test(testId))) return true
  for (const tail of ids.tails) {
    const match = tail.exec(testId)
    if (match && ids.literals.has(testId.slice(0, match.index))) return true
  }
  return ids.prefixes.has(testId.slice(0, testId.lastIndexOf('.')))
}

/** The app sets this ID somewhere in its source. It says the ID exists, not that the element is on screen. */
export const appHasTestId = (ids: AppTestIds, testId: string): boolean => {
  if (isDirectId(ids, testId)) return true
  return [...ids.suffixes].some((suffix) => testId.endsWith(suffix) && isDirectId(ids, testId.slice(0, -suffix.length)))
}
