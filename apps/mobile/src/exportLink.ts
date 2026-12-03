/** The export line around its link words: `before` + `linkWords` + `after` is the whole line. */
export type LinkedLine = {
  before: string
  linkWords: string
  after: string
}

/**
 * Finds `me.privacy.export.linkWords` inside a delete screen's `exportLine` (other-screens "Export my data": the words
 * are the link, so AZ and JA word order works without splitting the sentence into keys). Null unless the words appear
 * exactly once, word for word: then the whole line is the link, never a broken half-link.
 */
export const splitAtLinkWords = (line: string, linkWords: string): LinkedLine | null => {
  if (linkWords === '') return null
  const start = line.indexOf(linkWords)
  if (start < 0 || line.indexOf(linkWords, start + 1) >= 0) return null
  return { before: line.slice(0, start), linkWords, after: line.slice(start + linkWords.length) }
}
