export type SelfHarmListLanguage = 'en' | 'az' | 'ja' | 'ru'

export type SelfHarmListStatus = 'draft' | 'approved'

/**
 * One row of a list, with the ID it has in its source file so the advisor can review it row by row. `phrase` is written
 * the way the source file writes it (Azerbaijani with its own letters); the matcher normalises it once, at load.
 */
export type SelfHarmListRow = { id: string; phrase: string }

/** What `selfHarmRowsForReview` returns: for the development-time collision tool only (architecture 7.5, section 6). */
export type SelfHarmReviewRow = {
  id: string
  language: SelfHarmListLanguage
  role: 'phrase' | 'mask'
  path: 'latin' | 'japanese'
  /** The row as written in the package source. */
  written: string
  /** The row after the same clean-up the input gets; a Latin prefix token keeps its trailing `*`. */
  normalised: string
  /** Japanese rows only: the copy the row is checked against (A: katakana kept; B: katakana as hiragana). */
  copy: 'A' | 'B' | null
}
