import { defaultHealthNumberSettings, type HealthNumberRecord } from '@tothe100/platform-storage'
import { createSavedReadingsStore } from './savedReadings'

const record: HealthNumberRecord = {
  id: 'a',
  numberType: 'blood_pressure',
  value: 128,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn: '2026-12-28',
  inTargetRange: 'not_sure',
  source: 'manual',
  savedAt: '2026-12-20T09:00:00.000Z',
  dateSetOn: '2026-12-27',
  updatedAt: '2026-12-27T21:00:00.000Z',
}

it('the score gets the save time, the time of the last change and the day of the date of a reading, never its value', async () => {
  const store = createSavedReadingsStore({
    readings: { listReadings: async () => [record] },
    settings: { getSettings: async () => defaultHealthNumberSettings },
  })
  expect((await store.load()).readings).toEqual([
    { id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-28', savedAt: record.savedAt, changedAt: record.updatedAt, dateSetOn: '2026-12-27', inTargetRange: 'notSure' },
  ])
})
