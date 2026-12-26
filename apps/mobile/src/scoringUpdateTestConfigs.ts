import { currentScoringConfig, type PillarId, type ScoringConfig } from '@tothe100/core-scoring'

// Test-only scoring configs for the "Scoring updated" check (score display rules row 6, RF-113 item 8). Only v1 has
// shipped, so the tests make an older version from the current one. Not imported by shipped code.

/** The current config with a release day that stays when v1's own `releasedOn` moves before launch. */
export const releasedScoringConfig: ScoringConfig = { ...currentScoringConfig, releasedOn: '2026-12-02' }

const sameWeight = (weights: Record<PillarId, number>): Record<PillarId, number> =>
  Object.fromEntries(Object.keys(weights).map((id) => [id, 9])) as Record<PillarId, number>

/** A version before the current one that weighs every area the same, so most users' score differs under it. */
export const olderScoringConfig: ScoringConfig = {
  ...currentScoringConfig,
  version: 'v0-test',
  releasedOn: '2026-11-01',
  weights: sameWeight(currentScoringConfig.weights),
}

/** A version before the current one with other level bands only: the score itself is the same under both. */
export const sameScoreConfig: ScoringConfig = {
  ...currentScoringConfig,
  version: 'v0-test',
  releasedOn: '2026-11-01',
  levels: { good: 0.5, great: 0.9 },
}

/** The config history the app would have once a version follows `previous` (the current config last). */
export const historyAfter = (previous: ScoringConfig): readonly ScoringConfig[] => [previous, releasedScoringConfig]

/**
 * A version before the current one with the same points and another check-in window: drinks are added up over 14 days,
 * not 7. Only the derived input changes, so it moves the score only when the inputs are derived under it too (Hirao, #472).
 */
export const derivationOnlyConfig: ScoringConfig = {
  ...currentScoringConfig,
  version: 'v0-test',
  releasedOn: '2026-11-01',
  windows: { ...currentScoringConfig.windows, drinkDays: 14 },
}
