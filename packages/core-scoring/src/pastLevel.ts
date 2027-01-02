import { levelFor } from './calculateScore'
import { scoringConfigHistory, type ScoringConfig } from './consts/scoringConfig'
import type { Level, PillarId } from './types'

/** 'noWord': the area was measured, and only its name is shown. */
export type PastLevel = Level | 'noWord'

/**
 * Smoke-free in a past week (Dr. Fatima, 2 Jan 2027, for team builds). A stored row has the points and not the answer
 * behind them. 0 is always someone who smoked: "Quit plan", never "Getting started". From the "Great" limit it is someone
 * who never smoked or stopped at least 5 years ago. In between, the same points can be someone who just stopped, vapes or
 * is in a quit plan, so a level word could be wrong or discouraging, and a guessed "Quit plan" too: only the name.
 */
const pastSmokeFreeLevel = (fraction: number, level: Level): PastLevel => {
  if (fraction === 0) return 'quitPlan'
  return level === 'great' ? level : 'noWord'
}

/**
 * The level of an area in a stored score row, by the limits of the row's own version, never today's. `fraction`:
 * undefined when the area isn't in the row (not measured). Null: a version this app doesn't know.
 */
export const pastLevelFor = (
  id: PillarId,
  fraction: number | undefined,
  configVersion: string,
  history: readonly ScoringConfig[] = scoringConfigHistory,
): PastLevel | null => {
  const config = history.find(({ version }) => version === configVersion)
  if (!config) return null
  const level = levelFor(fraction ?? null, config)
  return id === 'smokeFree' && fraction !== undefined ? pastSmokeFreeLevel(fraction, level) : level
}
