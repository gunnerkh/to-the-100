// Japanese has no spaces, so a line can break inside a word. These stay in one piece where they are drawn (Halimat,
// looks-2026-12-25, notes.md 24).
const wholeWords = ['スコアのしくみ', '数えられます'] as const

const wordJoiner = '\u2060'

export const joinCharacters = (text: string): string => [...text].join(wordJoiner)

// For drawing only: a screen reader gets the plain text.
export const keepWordsWhole = (text: string): string => wholeWords.reduce((drawn, word) => drawn.replaceAll(word, joinCharacters(word)), text)
