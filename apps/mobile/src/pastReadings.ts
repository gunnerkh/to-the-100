import { sameImportedReadingMs, type HealthNumberRecord, type HealthNumbersRepository, type ImportedReadingRecord } from '@tothe100/platform-storage'
import type { HealthNumberId } from './areaDetail'
import { healthNumberIds, numberForType } from './healthNumberEntry'
import type { ReadableStore } from './hooks'

// Every saved health reading with its value, for the past readings list, the change page and the Health
// numbers page only (health-numbers 6 and 7, pillar-detail 10).
// Not in `SavedReadingsProvider`: that one is read by the whole app and never holds a value.
export type PastReadings = {
  // Typed or from a lab photo. Newest measured first, then newest saved.
  records: readonly HealthNumberRecord[]
  // Blood pressure from the health app, newest first.
  imported: readonly ImportedReadingRecord[]
  healthEraseCount?: number
}

export type PastReading = HealthNumberRecord | ImportedReadingRecord

export const isImportedReading = (reading: PastReading): reading is ImportedReadingRecord => reading.source === 'health'

/** What became of a reading from the health app (health-numbers 7.1). `by`: the reading that took its place. */
export type ReadingFate = { kind: 'saved' } | { kind: 'deleted' } | { kind: 'replaced'; by: string | null }

export type PastReadingsStore = ReadableStore<PastReadings> & {
  /** `reading` as the open page knows it: only one without an answer can be replaced. Ask after the whole download is saved. */
  fateOf: (reading: ImportedReadingRecord) => Promise<ReadingFate>
}

// Measured later first: by date, then by the time measured or, for a typed one, saved. The ID last, as in `listReadings`.
const timeOf = (reading: PastReading): number => Date.parse(isImportedReading(reading) ? reading.measuredAt : (reading.savedAt ?? reading.updatedAt))
const newestFirst = (a: PastReading, b: PastReading): number => {
  if (a.measuredOn !== b.measuredOn) return a.measuredOn < b.measuredOn ? 1 : -1
  return timeOf(b) - timeOf(a) || (a.id < b.id ? 1 : -1)
}

const bloodPressuresOf = ({ records, imported }: Pick<PastReadings, 'records' | 'imported'>): PastReading[] =>
  [...records.filter(({ numberType }) => numberType === 'blood_pressure'), ...imported].sort(newestFirst)

export type PastReadingsStoreOptions = {
  onExternalChange: PastReadingsStore['onExternalChange']
  readHealthEraseCount: PastReadingsStore['readHealthEraseCount']
}

export const createPastReadingsStore = (
  readings: Pick<HealthNumbersRepository, 'listReadings' | 'listImportedReadings' | 'whatBecameOf'>,
  { onExternalChange, readHealthEraseCount }: PastReadingsStoreOptions,
): PastReadingsStore => {
  const list = async () => {
    const [records, imported] = await Promise.all([readings.listReadings(), readings.listImportedReadings()])
    return { records, imported }
  }
  return {
    load: async () => {
      const healthEraseCount = await readHealthEraseCount?.()
      return { ...(await list()), healthEraseCount }
    },
    fateOf: async (reading) => {
      const outcome = await readings.whatBecameOf(reading)
      if (outcome === null) return { kind: 'saved' }
      if (outcome === 'deleted' || reading.inTargetRange !== null) return { kind: 'deleted' }
      const saved = bloodPressuresOf(await list())
      const same = saved.find((other) => isImportedReading(other) && Math.abs(timeOf(other) - timeOf(reading)) < sameImportedReadingMs)
      return { kind: 'replaced', by: (same ?? saved[0])?.id ?? null }
    },
    onExternalChange,
    readHealthEraseCount,
  }
}

export type PastReadingsSection = { number: HealthNumberId; records: readonly PastReading[] }

/** Blood pressure, blood sugar, cholesterol, always all three. One from the health app stands between the typed ones by its time. */
export const pastReadingsSections = (readings: Pick<PastReadings, 'records' | 'imported'>): PastReadingsSection[] =>
  healthNumberIds.map((number) => ({
    number,
    records: number === 'bloodPressure' ? bloodPressuresOf(readings) : readings.records.filter(({ numberType }) => numberForType(numberType) === number),
  }))
