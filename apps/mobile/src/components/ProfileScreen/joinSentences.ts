/** One text of several sentences: Japanese has no space between them. */
export const joinSentences = (language: string, ...sentences: string[]): string => sentences.join(language === 'ja' ? '' : ' ')
