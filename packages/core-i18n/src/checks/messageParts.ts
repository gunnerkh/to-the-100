import { IntlMessageFormat } from 'intl-messageformat'

// Reads ICU messages through intl-messageformat's own parser, so plural branches, `#` and nested arguments are
// understood instead of guessed with a regular expression.

type MessageElement = ReturnType<IntlMessageFormat['getAst']>[number]

// Element types from @formatjs/icu-messageformat-parser (enum TYPE). Pinned by the tests in checks.test.ts.
const literalType = 0
const argumentKinds: Record<number, string> = {
  1: 'text',
  2: 'number',
  3: 'date',
  4: 'time',
  5: 'select',
  6: 'plural',
}

const parse = (message: string, language: string): MessageElement[] => new IntlMessageFormat(message, language).getAst()

const childBranches = (element: MessageElement): MessageElement[][] => {
  if ('options' in element) return Object.values(element.options).map((option) => option.value)
  if ('children' in element) return [element.children]
  return []
}

const walk = (elements: MessageElement[], visit: (element: MessageElement) => void): void => {
  for (const element of elements) {
    visit(element)
    for (const branch of childBranches(element)) walk(branch, visit)
  }
}

/** Every argument as "name:kind", sorted and without repeats: `{count, plural, ...}` gives "count:plural". */
export const messageArguments = (message: string, language: string): string[] => {
  const found = new Set<string>()
  walk(parse(message, language), (element) => {
    const kind = argumentKinds[element.type]
    if (kind && 'value' in element) found.add(`${element.value}:${kind}`)
  })
  return [...found].sort()
}

/** The words a user reads: literal text only, with every argument or `#` replaced by a space. */
export const visibleText = (message: string, language: string): string => {
  const parts: string[] = []
  walk(parse(message, language), (element) => {
    parts.push(element.type === literalType && 'value' in element ? element.value : ' ')
  })
  return parts.join('')
}

/** Plural or select branches with no text at all, as "argument.branch", for example "missing.other". */
export const emptyBranches = (message: string, language: string): string[] => {
  const empty: string[] = []
  walk(parse(message, language), (element) => {
    if (!('options' in element)) return
    for (const [branch, option] of Object.entries(element.options)) {
      const text = option.value.map((child) => (child.type === literalType && 'value' in child ? child.value : '#')).join('')
      if (text.trim().length === 0) empty.push(`${element.value}.${branch}`)
    }
  })
  return empty
}
