import type { CheckInSentRecord } from '../src/checkInRepository'
import type { CheckInSyncRecord } from '../src/types'

const answers = ['mood', 'moodTags', 'rested', 'drinks', 'smokeFree', 'goodGroups', 'limitAnswer', 'limitGroups', 'extras', 'doneAt'] as const

const isWhole = (record: CheckInSentRecord): record is CheckInSyncRecord => answers.every((field) => record[field] !== undefined)

/** What `getSyncRecords` gives while nothing waits: the whole record. Throws when answers are missing. */
export const wholeCheckIn = (record: CheckInSentRecord | undefined): CheckInSyncRecord => {
  if (!record || !isWhole(record)) throw new Error('Not a whole check-in')
  return record
}
