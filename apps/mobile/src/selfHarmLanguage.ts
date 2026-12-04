import { selfHarmMasksEn, selfHarmPhrasesEn, type SelfHarmListRow } from './consts'

// The on-phone check for explicit self-harm language (need-help.md 4.1-4.4; the matching rules are section 2 of
// docs/compliance/self-harm-phrases-draft-2026-12-04.md). Pure: no I/O, no async, nothing logged, stored or sent, in
// any build. It answers only yes or no, never which phrase matched. No fuzzy matching, no negation logic.

// Apostrophe-like characters are deleted, so "don't", "don’t" and "dont" are one token (step 3).
const apostrophes = /['’‘ʼ`´′]/g
// `toLowerCase` turns "İ" (Azerbaijani and Turkish keyboards) into "i" plus a combining dot (U+0307); without this the
// dot would become a space and split "KİLL" into "ki ll" (Seima, 4 Dec).
const combiningDotAbove = /\u0307/g
const notLetterOrDigit = /[^a-z0-9]+/g
const sameLetterThreeOrMore = /([a-z])\1{2,}/g
// A token step 1 can never produce: a masked span becomes this one token (step 2).
const maskedToken = '#'

const tokensOf = (row: SelfHarmListRow): readonly string[] => row.tokens.split(' ')

// Every shipped language's list runs on every input, whatever the app language (section 2). English only today.
const phrases = selfHarmPhrasesEn.map(tokensOf)
// Longest first, so the longest safe compound at a position wins.
const masks = selfHarmMasksEn.map(tokensOf).sort((a, b) => b.length - a.length)

/** Step 1: NFKC, `toLowerCase` (never the locale version), the dot of a lowered İ out, apostrophes out, other marks to spaces, long runs cut. */
export const normaliseForSelfHarmCheck = (text: string): string[] => {
  const words = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(combiningDotAbove, '')
    .replace(apostrophes, '')
    .replace(notLetterOrDigit, ' ')
    .replace(sameLetterThreeOrMore, '$1')
    .split(' ')
    .filter((word) => word.length > 0)
  // Step 7: "my self" is "myself".
  return words.reduce<string[]>((tokens, word) => {
    if (word === 'self' && tokens[tokens.length - 1] === 'my') tokens[tokens.length - 1] = 'myself'
    else tokens.push(word)
    return tokens
  }, [])
}

const startsAt = (tokens: readonly string[], index: number, sequence: readonly string[]): boolean =>
  sequence.every((token, offset) => tokens[index + offset] === token)

// Step 2: only the masked span is replaced; the rest of the text is still checked.
const maskSafeCompounds = (tokens: readonly string[]): string[] => {
  const masked: string[] = []
  let index = 0
  while (index < tokens.length) {
    const mask = masks.find((sequence) => startsAt(tokens, index, sequence))
    if (mask) {
      masked.push(maskedToken)
      index += mask.length
    } else {
      masked.push(tokens[index] ?? '')
      index += 1
    }
  }
  return masked
}

/** True when the text holds an explicit self-harm phrase as whole tokens in a row (step 3). Only true or false. */
export const hasSelfHarmLanguage = (text: string): boolean => {
  const tokens = maskSafeCompounds(normaliseForSelfHarmCheck(text))
  return phrases.some((phrase) => tokens.some((_, index) => startsAt(tokens, index, phrase)))
}
