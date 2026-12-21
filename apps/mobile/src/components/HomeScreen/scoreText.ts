import type { TFunction } from 'i18next'
import { baselineDays } from '../../consts'
import type { ScoreCardView, ScoreStatus } from '../../homeState'

// Texts of the score card (score display rules, decision table). One status line, never two.

const brandName = 'To-the-100'

// G01: non-breaking hyphens, so the name never splits across lines. Visible text only; screen readers get the plain name.
export const keepNameTogether = (text: string): string => text.replaceAll(brandName, brandName.replaceAll('-', '‑'))

// Null while the last weekly score is read (the card shows a placeholder line).
export const statusText = (t: TFunction, status: ScoreStatus): string | null => {
  switch (status.kind) {
    case 'pending':
      return null
    case 'baseline':
      return t('home.score.baseline', { day: status.day, total: status.total })
    case 'waiting':
      return t(`home.score.waiting.${status.reviewDay}`)
    case 'updated':
      return t('home.score.updated')
    case 'trend':
      if (status.change > 0) return t('home.score.trendUp', { count: status.change })
      if (status.change < 0) return t('home.score.trendDown', { count: -status.change })
      return t('home.score.trendSame')
  }
}

// The one status line under the label, or null while loading.
export const statusLineFor = (t: TFunction, card: ScoreCardView): string | null => {
  if (card.kind === 'number') return statusText(t, card.status)
  if (card.kind === 'building') return t('home.score.building', { missing: card.missing })
  if (card.kind === 'off') return t('home.score.off')
  return null
}

// Which line comes after the baseline week while the last weekly score is read: "Scoring updated" when the row 6 check
// is already true (it needs no weekly score), else a trend line. Null before (a baseline day) and once the line shows.
const nextAfterBaseline = (card: ScoreCardView): 'trend' | 'updated' | null => {
  if (card.kind !== 'number' || card.status.kind !== 'pending' || !card.status.afterBaseline) return null
  return card.status.scoringUpdated ? 'updated' : 'trend'
}

// While the last weekly score is read after the baseline week, the card keeps room for "See why" (rows 7 and 8).
export const keepsSeeWhyRoom = (card: ScoreCardView): boolean => nextAfterBaseline(card) === 'trend'

// The same for "See what changed" when "Scoring updated" comes next (row 6; Halimat, #472).
export const keepsSeeWhatChangedRoom = (card: ScoreCardView): boolean => nextAfterBaseline(card) === 'updated'

// While the status line waits, the card is laid out with the line that most likely comes next (never shown or read),
// so it keeps its height at every width and text size: "Scoring updated" or a trend line once the baseline week is
// over, else a baseline day (RF-113 follow-up; row 6, #472). Its link gets room in the same cases only.
export const waitingStatusSample = (t: TFunction, card: ScoreCardView): string => {
  const next = nextAfterBaseline(card)
  if (next === 'updated') return t('home.score.updated')
  if (next === 'trend') return t('home.score.trendDown', { count: 2 })
  return t('home.score.baseline', { day: 1, total: baselineDays })
}

export const statusA11y = (t: TFunction, status: ScoreStatus): string | null => {
  switch (status.kind) {
    case 'pending':
      return null
    case 'baseline':
      return t('home.score.a11y.baseline', { day: status.day, total: status.total })
    case 'waiting':
      return t(`home.score.a11y.waiting.${status.reviewDay}`)
    case 'updated':
      return t('home.score.a11y.updated')
    case 'trend':
      if (status.change > 0) return t('home.score.a11y.trendUp', { count: status.change })
      if (status.change < 0) return t('home.score.a11y.trendDown', { count: -status.change })
      return t('home.score.a11y.trendSame')
  }
}

// The card's screen reader label (decision table "Screen reader" column). Never a number below 6 areas.
export const scoreCardA11yLabel = (t: TFunction, card: ScoreCardView): string => {
  switch (card.kind) {
    case 'loading':
      return t('home.score.loadingA11yLabel')
    case 'off':
      return t('home.score.a11y.off')
    case 'building':
      return t('home.score.a11y.building', { count: card.measured, total: card.total, missing: card.missing })
    case 'number':
      return [
        t('home.score.a11y.number', { score: card.score }),
        statusA11y(t, card.status),
        t('home.score.a11y.areas', { count: card.measured, total: card.total }),
      ]
        .filter((part) => part !== null)
        .join(' ')
  }
}
