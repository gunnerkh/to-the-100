import { pseudoLengthIncrease } from './consts/locales'
import type { TranslationTree } from './types'

const accentedLetters: Record<string, string> = {
  a: 'á', b: 'ƀ', c: 'ç', d: 'ď', e: 'é', f: 'ƒ', g: 'ğ', h: 'ĥ', i: 'í', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ',
  n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'ü', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Á', B: 'Ɓ', C: 'Ç', D: 'Ď', E: 'É', F: 'Ƒ', G: 'Ğ', H: 'Ĥ', I: 'Í', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ',
  N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Ü', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
}

const branchingArgumentTypes = new Set(['plural', 'select', 'selectordinal'])

const accentText = (text: string): string =>
  Array.from(text, (character) => accentedLetters[character] ?? character).join('')

// Returns the index just after the brace that closes the one at `openIndex`.
const findClosingBrace = (message: string, openIndex: number): number => {
  let depth = 0
  for (let index = openIndex; index < message.length; index += 1) {
    if (message[index] === '{') depth += 1
    if (message[index] === '}') depth -= 1
    if (depth === 0) return index + 1
  }
  return message.length
}

// Rewrites the "one {…} other {…}" part of a plural or select argument, accenting only the branch text.
const accentBranches = (branches: string): string => {
  let output = ''
  let index = 0
  while (index < branches.length) {
    if (branches[index] !== '{') {
      output += branches[index]
      index += 1
      continue
    }
    const end = findClosingBrace(branches, index)
    output += `{${accentMessage(branches.slice(index + 1, end - 1))}}`
    index = end
  }
  return output
}

const accentArgument = (argument: string): string => {
  const [, type] = argument.split(',').map((part) => part.trim())
  if (!type || !branchingArgumentTypes.has(type)) return `{${argument}}`
  const headerEnd = argument.indexOf(',', argument.indexOf(',') + 1) + 1
  return `{${argument.slice(0, headerEnd)}${accentBranches(argument.slice(headerEnd))}}`
}

// Accents an ICU message while leaving placeholders such as {name} and plural keywords untouched.
const accentMessage = (message: string): string => {
  let output = ''
  let index = 0
  while (index < message.length) {
    if (message[index] !== '{') {
      const nextBrace = message.indexOf('{', index)
      const textEnd = nextBrace === -1 ? message.length : nextBrace
      output += accentText(message.slice(index, textEnd))
      index = textEnd
      continue
    }
    const end = findClosingBrace(message, index)
    output += accentArgument(message.slice(index + 1, end - 1))
    index = end
  }
  return output
}

export const pseudoLocalizeMessage = (message: string): string => {
  const padding = '~'.repeat(Math.max(1, Math.ceil(message.length * pseudoLengthIncrease) - 2))
  return `[${accentMessage(message)}${padding}]`
}

export const pseudoLocalizeTree = <Tree extends TranslationTree>(tree: Tree): Tree =>
  Object.fromEntries(
    Object.entries(tree).map(([key, value]) => [
      key,
      typeof value === 'string' ? pseudoLocalizeMessage(value) : pseudoLocalizeTree(value),
    ]),
  ) as Tree
