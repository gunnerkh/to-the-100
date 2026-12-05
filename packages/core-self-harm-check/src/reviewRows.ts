import { selfHarmMasksAz, selfHarmMasksEn, selfHarmMasksJa, selfHarmMasksRu, selfHarmPhrasesAz, selfHarmPhrasesEn, selfHarmPhrasesJa, selfHarmPhrasesJaRomaji, selfHarmPhrasesRu } from './consts'
import { compileJapaneseRow } from './japanesePath'
import { compileLatinRow, latinRowText } from './latinPath'
import type { SelfHarmListLanguage, SelfHarmListRow, SelfHarmReviewRow } from './types'

// For the development-time collision tool only (architecture 7.5, section 6): each row's ID and the exact form the
// matcher compares, built with the matcher's own functions so the tool and the phone can't disagree.

type Source = { rows: readonly SelfHarmListRow[]; language: SelfHarmListLanguage; role: SelfHarmReviewRow['role'] }

const latinSources: readonly Source[] = [
  { rows: selfHarmPhrasesEn, language: 'en', role: 'phrase' },
  { rows: selfHarmMasksEn, language: 'en', role: 'mask' },
  { rows: selfHarmPhrasesAz, language: 'az', role: 'phrase' },
  { rows: selfHarmMasksAz, language: 'az', role: 'mask' },
  { rows: selfHarmPhrasesJaRomaji, language: 'ja', role: 'phrase' },
  { rows: selfHarmPhrasesRu, language: 'ru', role: 'phrase' },
  { rows: selfHarmMasksRu, language: 'ru', role: 'mask' },
]

const japaneseSources: readonly Source[] = [
  { rows: selfHarmPhrasesJa, language: 'ja', role: 'phrase' },
  { rows: selfHarmMasksJa, language: 'ja', role: 'mask' },
]

export const selfHarmRowsForReview = (): readonly SelfHarmReviewRow[] => [
  ...latinSources.flatMap(({ rows, language, role }) =>
    rows.map((row): SelfHarmReviewRow => ({
      id: row.id,
      language,
      role,
      path: 'latin',
      written: row.phrase,
      normalised: latinRowText(compileLatinRow(row, language)),
      copy: null,
    })),
  ),
  ...japaneseSources.flatMap(({ rows, language, role }) =>
    rows.map((row): SelfHarmReviewRow => {
      const compiled = compileJapaneseRow(row)
      return { id: row.id, language, role, path: 'japanese', written: row.phrase, normalised: compiled.text, copy: compiled.copy }
    }),
  ),
]
