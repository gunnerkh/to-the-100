import { laterOf, requiredDataTypes, toLocalDateKey, type HealthAdapter, type HealthDataSources, type HealthDataType, type HealthProfileDetails, type SleepSegment } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'

const noSources: HealthDataSources = { steps: [], sleep: [] }
const noProfileDetails: HealthProfileDetails = { birthYear: null, sex: null, heightCm: null, wheelchair: null }

/** Every read of the phone's health app. A new one in `HealthAdapter` doesn't compile here until it goes through the floor too. */
type HealthReads = Pick<HealthAdapter, Extract<keyof HealthAdapter, `read${string}`>>

// By calendar day, so a day of 23 or 25 hours is one day too.
const startOfNextLocalDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)

/**
 * Apple Health and Health Connect read only from the Health import floor on (decision 53; Dr. Fatima's F15 checklist
 * R1-R5): after "Delete my health information" past days are never copied back, new ones still come in.
 *
 * - No floor: every read as before.
 * - A floor: steps only for days after the floor's day. Steps come as one total per day, so the day of the deletion
 *   is skipped whole (it would bring back the steps taken before the deletion). Sleep is cut at the floor itself.
 *   Workout recordings that started before it, and blood pressure measured before it, are left out by the adapter, before
 *   it puts recordings together or drops copies (the check here is a second guard); weights measured before it are left
 *   out too. Of the profile details only wheelchair use is: the delete removes it and keeps birth year, sex and height
 *   (compliance 3, profile on the delete), and the health app gives it no date. The person answers it again.
 *   Data sources follow the same rule, so no app is named for data that isn't used: step apps from the day after the
 *   floor's day, sleep apps from the floor itself (RF-235).
 * - `canReadHealth: false` (signed in, the server's erase time not known yet, or the floor could not be read):
 *   nothing is read, so Home shows "no data yet" and nothing deleted can come back. It fails closed.
 * - No valid health agreement, or it can't be read: the same. It is asked for last, once the floor is known and right before
 *   the read, so one withdrawn while the floor was looked up stops the read itself (RF-241).
 *
 * Permission checks and the settings link are unchanged: only data reads go through the floor.
 *
 * With `isWanted` (Connected data and the weight, which must not take what was held back for "no data") a read rejects instead of
 * answering "no data", and it doesn't start when it isn't wanted any more once the floor is known.
 */
export const createFlooredHealthAdapter = (
  adapter: HealthAdapter,
  readFloor: () => Promise<HealthImportFloor>,
  hasHealthConsent: () => Promise<boolean>,
  isWanted?: () => boolean,
): HealthAdapter => {
  const readAgreedFloor = async (): Promise<HealthImportFloor> => {
    const current = await readFloor()
    if (!current.canReadHealth || (await hasHealthConsent())) return current
    return { canReadHealth: false, reason: 'offline' }
  }

  const floor = async (): Promise<HealthImportFloor> => {
    if (isWanted) {
      const current = await readAgreedFloor()
      if (!current.canReadHealth || !isWanted()) throw new Error('Health is held back')
      return current
    }
    try {
      return await readAgreedFloor()
    } catch {
      return { canReadHealth: false, reason: 'offline' }
    }
  }

  const sinceOf = (current: HealthImportFloor): Date | null =>
    current.canReadHealth && current.healthImportSince !== null ? new Date(current.healthImportSince) : null

  const reads: HealthReads = {
    readDailySteps: async (range) => {
      const current = await floor()
      const noSteps = range.dateKeys.map((date) => ({ date, steps: null }))
      if (!current.canReadHealth) return noSteps
      const since = sinceOf(current)
      if (!since) return adapter.readDailySteps(range)
      const sinceKey = toLocalDateKey(since)
      if (range.dateKeys.every((date) => date <= sinceKey)) return noSteps
      const days = await adapter.readDailySteps(range)
      return days.map((day) => (day.date <= sinceKey ? { date: day.date, steps: null } : day))
    },
    readSleepSegments: async (range) => {
      const current = await floor()
      if (!current.canReadHealth) return []
      const since = sinceOf(current)
      if (!since) return adapter.readSleepSegments(range)
      if (since.getTime() >= range.end.getTime()) return []
      const segments = await adapter.readSleepSegments(range)
      return segments
        .filter((segment) => segment.end.getTime() > since.getTime())
        .map((segment): SleepSegment => (segment.start.getTime() < since.getTime() ? { ...segment, start: since } : segment))
    },
    readDataSources: async (range, dataTypes = requiredDataTypes, askedSince) => {
      const current = await floor()
      if (!current.canReadHealth) return noSources
      const since = sinceOf(current)
      if (!since) return adapter.readDataSources(range, dataTypes, askedSince)
      const readFrom = async (dataType: HealthDataType, floorOfType: Date) => {
        const from = laterOf(floorOfType, askedSince)
        if (!dataTypes.includes(dataType) || from.getTime() >= range.end.getTime()) return []
        // The iPhone answers both types whatever is asked for: only this one was read from its own start.
        return (await adapter.readDataSources(range, [dataType], from))[dataType]
      }
      const [steps, sleep] = await Promise.all([readFrom('steps', startOfNextLocalDay(since)), readFrom('sleep', since)])
      return { steps, sleep }
    },
    readWorkouts: async (range, options) => {
      const current = await floor()
      if (!current.canReadHealth) return []
      const floorSince = sinceOf(current)
      const since = floorSince ? laterOf(floorSince, options.since) : (options.since ?? null)
      if (since && since.getTime() >= range.end.getTime()) return []
      const workouts = await adapter.readWorkouts(range, { ...options, since })
      return since ? workouts.filter(({ start }) => start.getTime() >= since.getTime()) : workouts
    },
    readWeights: async (range) => {
      const current = await floor()
      if (!current.canReadHealth) return []
      const since = sinceOf(current)
      if (since && since.getTime() >= range.end.getTime()) return []
      const weights = await adapter.readWeights(range)
      return since ? weights.filter(({ measuredAt }) => measuredAt.getTime() >= since.getTime()) : weights
    },
    readBloodPressure: async (range, askedSince) => {
      const current = await floor()
      if (!current.canReadHealth) return []
      const floorSince = sinceOf(current)
      const since = floorSince ? laterOf(floorSince, askedSince) : (askedSince ?? null)
      if (since && since.getTime() >= range.end.getTime()) return []
      const readings = await adapter.readBloodPressure(range, since)
      return since ? readings.filter(({ measuredAt }) => measuredAt.getTime() >= since.getTime()) : readings
    },
    readProfileDetails: async (details) => {
      const current = await floor()
      if (!current.canReadHealth) return noProfileDetails
      const read = await adapter.readProfileDetails(details)
      return sinceOf(current) ? { ...read, wheelchair: null } : read
    },
  }
  return { ...adapter, ...reads }
}
