import type { HealthNumberRecord, HealthNumbersRepository } from '@tothe100/platform-storage'
import type { HealthNumberId } from './areaDetail'
import { healthNumberIds, numberForType } from './healthNumberEntry'
import type { ReadableStore } from './hooks'

// Every saved health reading with its value, for the past readings list, the change page and the Health
// numbers page only (health-numbers 6 and 7, pillar-detail 10).
// Not in `SavedReadingsProvider`: that one is read by the whole app and never holds a value.
export type PastReadings = {
  // Newest measured first, then newest saved.
  records: readonly HealthNumberRecord[]
  healthEraseCount?: number
}

export type PastReadingsStore = ReadableStore<PastReadings>

export type PastReadingsStoreOptions = {
  onExternalChange: PastReadingsStore['onExternalChange']
  readHealthEraseCount: PastReadingsStore['readHealthEraseCount']
}

export const createPastReadingsStore = (
  readings: Pick<HealthNumbersRepository, 'listReadings'>,
  { onExternalChange, readHealthEraseCount }: PastReadingsStoreOptions,
): PastReadingsStore => ({
  load: async () => {
    const healthEraseCount = await readHealthEraseCount?.()
    return { records: await readings.listReadings(), healthEraseCount }
  },
  onExternalChange,
  readHealthEraseCount,
})

export type PastReadingsSection = { number: HealthNumberId; records: readonly HealthNumberRecord[] }

/** Blood pressure, blood sugar, cholesterol, always all three. */
export const pastReadingsSections = (records: readonly HealthNumberRecord[]): PastReadingsSection[] =>
  healthNumberIds.map((number) => ({ number, records: records.filter(({ numberType }) => numberForType(numberType) === number) }))
