import { currentScoringConfig, isLaterReading, type StoredHealthReading } from '@tothe100/core-scoring'
import type { HealthNumberRecord, ImportedReadingRecord, HealthNumberSettingsRepository, HealthNumbersRepository, ScoreChange, TargetRangeRowAnswer } from '@tothe100/platform-storage'
import type { HealthNumberId } from './areaDetail'
import { numberForType } from './healthNumberEntry'
import { daysBetween } from './homeState'

// Which health numbers have a saved reading, and what the score reads of them. Never a value.
export type SavedReadings = {
  // "YYYY-MM-DD" of the newest reading per number.
  latestOn: Partial<Record<HealthNumberId, string>>
  bloodSugarLeftOut: boolean
  // Every saved reading, for `latestHealthNumbers`: a past day counts only the ones measured and saved by then.
  readings: readonly StoredHealthReading[]
  // The deleted and late readings past scores still have to follow, read before these readings: a change on it is already in
  // them. Left out: none.
  scoreChanges?: readonly ScoreChange[]
  // The health erase count from before they were read (RF-131). Undefined when the store has none.
  healthEraseCount?: number
}

export type ReadingsForScore = Pick<SavedReadings, 'readings' | 'bloodSugarLeftOut' | 'scoreChanges'> & {
  // The days from which a deleted reading may have counted, for a past day scored again (`followDeletions`).
  justDeletedDays?: readonly string[]
  // Single days on which one may have counted, only guessed (`isFirstDayGuess`, RF-283).
  maybeDeletedDays?: readonly string[]
}

export const noSavedReadings: SavedReadings = { latestOn: {}, bloodSugarLeftOut: false, readings: [] }

/** Any saved reading, also one that doesn't count. */
export const hasSavedReadings = ({ readings }: SavedReadings): boolean => readings.length > 0

export type SavedReadingsStore = {
  load: () => Promise<SavedReadings>
  readHealthEraseCount?: () => Promise<number>
  // A reading saved here, one from another phone, or a health erase. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
}

export type SavedReadingsRepositories = {
  readings: Pick<HealthNumbersRepository, 'listReadings' | 'listImportedReadings'>
  settings: Pick<HealthNumberSettingsRepository, 'getSettings'>
}

export type SavedReadingsStoreOptions = {
  onExternalChange: SavedReadingsStore['onExternalChange']
  readHealthEraseCount: SavedReadingsStore['readHealthEraseCount']
  // platform-storage's `readScoreChanges` on the store's database. `undefined`: none (tests).
  readScoreChanges: (() => Promise<readonly ScoreChange[]>) | undefined
}

const targetAnswers = { yes: 'yes', no: 'no', not_sure: 'notSure' } as const satisfies Record<TargetRangeRowAnswer, StoredHealthReading['inTargetRange']>

export const toImportedReading = ({ id, numberType, measuredOn, measuredAt, savedAt, updatedAt, inTargetRange }: ImportedReadingRecord): StoredHealthReading => ({
  id,
  marker: numberType,
  measuredOn,
  savedAt,
  measuredAt,
  changedAt: updatedAt,
  inTargetRange: inTargetRange === null ? null : targetAnswers[inTargetRange],
})

export const toStoredReading = ({ id, numberType, measuredOn, savedAt, dateSetOn, updatedAt, inTargetRange }: HealthNumberRecord): StoredHealthReading => ({
  id,
  marker: numberType,
  measuredOn,
  // Only a row from an older server has no save time. The last write is never earlier.
  savedAt: savedAt ?? updatedAt,
  changedAt: updatedAt,
  dateSetOn,
  inTargetRange: targetAnswers[inTargetRange],
})

export const createSavedReadingsStore = (
  { readings, settings }: SavedReadingsRepositories,
  { onExternalChange, readHealthEraseCount, readScoreChanges }: SavedReadingsStoreOptions,
): SavedReadingsStore => ({
  load: async () => {
    const healthEraseCount = await readHealthEraseCount?.()
    // Before the rows: a deletion that comes in between is then in the rows and not here, never the other way round.
    const scoreChanges = ((await readScoreChanges?.()) ?? []).filter(({ kind }) => kind === 'readingArrived' || kind === 'readingDeleted')
    const [typed, imported, { bloodSugarLeftOut }] = await Promise.all([readings.listReadings(), readings.listImportedReadings(), settings.getSettings()])
    const latestOn: SavedReadings['latestOn'] = {}
    // The newest, answered or not: one from the health app without an answer is saved and doesn't count, like a "No"
    // (pillar-detail 10, Halimat, 27 Dec 2026).
    for (const { numberType, measuredOn } of [...typed, ...imported]) {
      const number = numberForType(numberType)
      const known = latestOn[number]
      if (known === undefined || measuredOn > known) latestOn[number] = measuredOn
    }
    return { latestOn, bloodSugarLeftOut, readings: [...typed.map(toStoredReading), ...imported.map(toImportedReading)], scoreChanges, healthEraseCount }
  },
  onExternalChange,
  readHealthEraseCount,
})

/** The blood pressure from the health app that waits for an answer. The newest, when there is another whose page is open. */
export const unansweredReadingOf = ({ readings }: SavedReadings): StoredHealthReading | null =>
  readings
    .filter(({ inTargetRange, deleted }) => inTargetRange === null && !deleted)
    .reduce<StoredHealthReading | null>((newest, reading) => (newest && isLaterReading(newest, reading) ? newest : reading), null)

export const isReadingCurrent = (measuredOn: string, today: string): boolean =>
  daysBetween(measuredOn, today) <= currentScoringConfig.healthNumbers.validDays

/**
 * A reading from the last 12 months that isn't left out, whatever the answer about the doctor's target. In an area that
 * isn't measured it is a "No" or "Not sure", so it is saved but doesn't count (home-and-pillars A1).
 */
export const hasSavedReadingFor = ({ latestOn, bloodSugarLeftOut }: SavedReadings, today: string): boolean =>
  Object.entries(latestOn).some(([number, measuredOn]) => !(number === 'bloodSugar' && bloodSugarLeftOut) && isReadingCurrent(measuredOn, today))

/**
 * A blood sugar reading from the last 12 months, left out of the score, with any answer about the doctor's target. It
 * doesn't take the area off Areas to add, so `hasSavedReadingFor` leaves it out.
 */
export const hasLeftOutReadingFor = ({ latestOn, bloodSugarLeftOut }: SavedReadings, today: string): boolean =>
  bloodSugarLeftOut && latestOn.bloodSugar !== undefined && isReadingCurrent(latestOn.bloodSugar, today)
