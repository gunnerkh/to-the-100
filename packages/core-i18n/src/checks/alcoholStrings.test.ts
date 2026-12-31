import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { supportedLanguages } from '../consts'
import { translations } from '../translations'

// The three alcohol questions and the drink sizes (2f): the words are Dr. Fatima's (English) and Seima's (approved for
// meaning), so the app's texts are compared with their files.
const strings = readFileSync(fileURLToPath(new URL('../../../../docs/localisation/step2-alcohol-strings.md', import.meta.url)), 'utf8')

const plain = (text: string) => text.replaceAll('\\u00A0', ' ').replaceAll('\u00A0', ' ')
const cellsOf = (row: string): string[] => {
  const line = strings.split('\n').find((candidate) => candidate.startsWith(`| ${row} |`))
  if (!line) throw new Error(`No row ${row} in step2-alcohol-strings.md`)
  return line.split('|').slice(1, -1).map((cell) => plain(cell.trim()))
}
const isBranch = (node: unknown): node is Readonly<Record<string, unknown>> => typeof node === 'object' && node !== null
const valueAt = (language: 'en' | 'az' | 'ja', key: string): string => {
  const value = key.split('.').reduce<unknown>((node, part) => (isBranch(node) ? node[part] : undefined), translations[language])
  if (typeof value !== 'string') throw new Error(`No text ${key} in ${language}`)
  return value
}

const oneLine = ['checkIn.drinks.helper', 'checkIn.drinks.strongerDrinks']
const lists = ['checkIn.drinks.oneDrinkExamples', 'checkIn.drinks.containerCounts']

describe('the three alcohol questions and the drink sizes (2f)', () => {
  it.each([
    ['1', 'alcoholQuestions.intro'],
    ['2', 'alcoholQuestions.days.title'],
    ['3', 'alcoholQuestions.usual.title'],
    ['4', 'alcoholQuestions.most.title'],
    ['5', 'alcoholQuestions.chooseHigher'],
    ['7', 'alcoholQuestions.answer.lessThan1'],
    ['9', 'alcoholQuestions.answer.none'],
    ['10', 'alcoholQuestions.answer.upTo1'],
    ['11', 'alcoholQuestions.answer.two'],
    ['12', 'alcoholQuestions.answer.three'],
    ['13', 'alcoholQuestions.answer.fourTo5'],
    ['14', 'alcoholQuestions.answer.sixPlus'],
    ['16', 'checkIn.drinks.helper'],
    ['17', 'checkIn.drinks.strongerDrinks'],
  ])('row %s, %s, is word for word in every language', (row, key) => {
    const [, , en, az, , ja] = cellsOf(row)
    expect({ en: plain(valueAt('en', key)), az: plain(valueAt('az', key)), ja: valueAt('ja', key) }).toEqual({ en, az, ja })
  })

  it.each([
    ['checkIn.drinks.oneDrinkExamples', ['18', '19', '20', '21', '21a']],
    ['checkIn.drinks.containerCounts', ['22', '23', '24', '25', '26', '27', '27a']],
  ])('%s has the signed sizes, one per line', (key, rows) => {
    const cells = rows.map(cellsOf)
    const isUsed = (cell: string | undefined) => cell !== undefined && cell !== 'none'
    expect(plain(valueAt('en', key)).split('\n').map((line) => line.replace(' | ', ': '))).toEqual(cells.map(([, en]) => en).filter(isUsed))
    expect(plain(valueAt('az', key)).split('\n')).toEqual(cells.filter(([, , drink]) => isUsed(drink)).map(([, , drink, amount]) => `${drink} | ${amount}`))
    expect(valueAt('ja', key).split('\n')).toEqual(cells.map(([, , , , drink, amount]) => `${drink} | ${amount}`))
  })

  it.each(supportedLanguages)('%s: every size has exactly one "|" and words on both sides', (language) => {
    for (const key of lists) {
      for (const line of valueAt(language, key).split('\n')) {
        const sides = line.split('|')
        expect(sides, `${key}: ${line}`).toHaveLength(2)
        for (const side of sides) expect(side.trim(), `${key}: ${line}`).not.toBe('')
      }
    }
  })

  it.each(supportedLanguages)('%s: a number and its "ml" never part', (language) => {
    for (const key of [...oneLine, ...lists]) expect(valueAt(language, key)).not.toMatch(/\d m?l\b/)
  })
})
