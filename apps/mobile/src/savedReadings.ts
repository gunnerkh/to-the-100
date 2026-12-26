import { currentScoringConfig } from '@tothe100/core-scoring'
import type { HealthNumberSettingsRepository, HealthNumbersRepository } from '@tothe100/platform-storage'
import type { HealthNumberId } from './areaDetail'
import { numberForType } from './healthNumberEntry'
import { daysBetween } from './homeState'

// Which health numbers have a saved reading, and from when. Never a value or the answer about the doctor's target.
export type SavedReadings = {
  // "YYYY-MM-DD" of the newest reading per number.
  latestOn: Partial<Record<HealthNumberId, string>>
  bloodSugarLeftOut: boolean
}

export const noSavedReadings: SavedReadings = { latestOn: {}, bloodSugarLeftOut: false }

export type SavedReadingsStore = {
  load: () => Promise<SavedReadings>
  // A reading saved here, one from another phone, or a health erase. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
}

export type SavedReadingsRepositories = {
  readings: Pick<HealthNumbersRepository, 'listReadings'>
  settings: Pick<HealthNumberSettingsRepository, 'getSettings'>
}

export const createSavedReadingsStore = (
  { readings, settings }: SavedReadingsRepositories,
  { onExternalChange }: Pick<SavedReadingsStore, 'onExternalChange'> = {},
): SavedReadingsStore => ({
  load: async () => {
    const [rows, { bloodSugarLeftOut }] = await Promise.all([readings.listReadings(), settings.getSettings()])
    const latestOn: SavedReadings['latestOn'] = {}
    for (const { numberType, measuredOn } of rows) {
      const number = numberForType(numberType)
      const known = latestOn[number]
      if (known === undefined || measuredOn > known) latestOn[number] = measuredOn
    }
    return { latestOn, bloodSugarLeftOut }
  },
  onExternalChange,
})

export const isReadingCurrent = (measuredOn: string, today: string): boolean =>
  daysBetween(measuredOn, today) <= currentScoringConfig.healthNumbers.validDays

/** A reading that would count once readings count: from the last 12 months, and not left out (home-and-pillars A1). */
export const hasSavedReadingFor = ({ latestOn, bloodSugarLeftOut }: SavedReadings, today: string): boolean =>
  Object.entries(latestOn).some(([number, measuredOn]) => !(number === 'bloodSugar' && bloodSugarLeftOut) && isReadingCurrent(measuredOn, today))
