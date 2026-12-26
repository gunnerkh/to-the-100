import { currentScoringConfig, type ScoreResult } from '@tothe100/core-scoring'
import type { TFunction } from 'i18next'
import { baselineDays } from '../../consts'
import { promisedAreasFor } from '../../firstScore'
import type { ScoreCardView, ScoreStatus } from '../../homeState'

// Texts of the score card (score display rules, decision table). One status line, never two.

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

// "Building your score" outside Home: the areas still needed, else the areas measured, never "0 of 11" (score display
// rules, "Too few areas that count at once").
export type BuildingCounts = { measured: number; total: number; missing: number | null }

export const buildingText = (t: TFunction, { measured, total, missing }: BuildingCounts): string => {
  if (missing !== null) return t('home.score.building', { missing })
  return measured === 0 ? t('onboarding.firstScore.buildingLine') : t('home.score.buildingMeasured', { count: measured, total })
}

export const buildingA11y = (t: TFunction, { measured, total, missing }: BuildingCounts): string => {
  if (missing !== null) return t('home.score.a11y.building', { count: measured, total, missing })
  return measured === 0 ? t('home.score.a11y.buildingMeasuredNone') : t('home.score.a11y.buildingMeasured', { count: measured, total })
}

// The measured line of How your score works and of Areas to add.
export const measuredAreasText = (t: TFunction, result: ScoreResult): string => {
  const missing = result.score === null ? promisedAreasFor(result) : null
  const count = result.measuredCount
  return missing === null ? t('scoreInfo.measuredCount', { count }) : t('scoreInfo.measuredBuilding', { count, missing })
}

// The one status line under the label, or null while loading.
export const statusLineFor = (t: TFunction, card: ScoreCardView): string | null => {
  if (card.kind === 'number') return statusText(t, card.status)
  if (card.kind === 'building') return card.missing === null ? t('home.score.buildingHome') : buildingText(t, card)
  if (card.kind === 'off') return t('home.score.off')
  if (card.kind === 'paused') return t('home.score.paused')
  return null
}

// The end of the line that looks like a link: the area page's link words, which these two lines end with.
export const statusLinkPartFor = (t: TFunction, card: ScoreCardView): string | undefined => {
  if (card.kind === 'off') return t('pillar.detail.scoreOffTurnOn')
  if (card.kind === 'paused') return t('pillar.detail.scorePausedSeeWhy')
  return undefined
}

// Which line comes after the baseline week while the last weekly score is read: "Scoring updated" when the row 6 check
// is already true (it needs no weekly score), else a trend line. Null before (a baseline day) and once the line shows.
// The loading card (the very first time, nothing stored yet) is laid out for a trend line with "See why", the tallest
// card a number can have, so it only shrinks (into a baseline day, "off" or "building"), never grows (Halimat, RF-119).
const nextAfterBaseline = (card: ScoreCardView): 'trend' | 'updated' | null => {
  if (card.kind === 'loading') return 'trend'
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

// The third line ("8 of 11 areas · How it works" at default text, "How it works" alone at large text). The loading card
// keeps room for it with every area counted (RF-119).
export const areasLineFor = (t: TFunction, card: ScoreCardView, isLarge: boolean): string | null => {
  if (card.kind !== 'number' && card.kind !== 'loading') return null
  if (isLarge) return t('home.score.howItWorks')
  const total = card.kind === 'number' ? card.total : Object.keys(currentScoringConfig.components).length
  return t('home.score.areas', { count: card.kind === 'number' ? card.measured : total, total })
}

// The rows a card reserves below its ring and title, in order: "out of 100" under the ring (default text), the status
// line, the areas line and the link row. A later state may only reserve the same rows or fewer (rule 8), so a cold start
// shrinks, never grows (RF-117, RF-119).
export type ScoreCardRows = { outOf100: boolean; statusLine: boolean; areasLine: boolean; linkRow: boolean }

export const scoreCardRowsFor = (card: ScoreCardView): ScoreCardRows => {
  const status = card.kind === 'number' ? card.status : null
  return {
    outOf100: card.kind === 'number' || card.kind === 'loading',
    statusLine: true,
    areasLine: card.kind === 'number' || card.kind === 'loading',
    linkRow:
      card.kind === 'off' ||
      card.kind === 'paused' ||
      card.kind === 'building' ||
      keepsSeeWhyRoom(card) ||
      keepsSeeWhatChangedRoom(card) ||
      status?.kind === 'updated' ||
      (status?.kind === 'trend' && status.seeWhy),
  }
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
    case 'paused':
      return t('home.score.a11y.paused')
    case 'building':
      if (card.missing !== null) return buildingA11y(t, card)
      return card.measured === 0
        ? t('home.score.a11y.buildingHomeNone')
        : t('home.score.a11y.buildingHome', { count: card.measured, total: card.total })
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
