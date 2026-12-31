import { defaultHealthNumberSettings, type HealthNumberRecord, type ImportedReadingRecord, type ScoreChange } from '@tothe100/platform-storage'
import { noSavedReadingsSafeguards } from './noSafeguardsTestHarness'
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
    readings: { listReadings: async () => [record], listImportedReadings: async () => [] },
    settings: { getSettings: async () => defaultHealthNumberSettings },
  }, noSavedReadingsSafeguards)
  expect((await store.load()).readings).toEqual([
    { id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-28', savedAt: record.savedAt, changedAt: record.updatedAt, dateSetOn: '2026-12-27', inTargetRange: 'notSure' },
  ])
})

it('one from the health app: with the time it was measured, and null while there is no answer', async () => {
  const imported: ImportedReadingRecord = {
    id: 'b',
    numberType: 'blood_pressure',
    source: 'health',
    numbers: null,
    measuredOn: '2026-12-29',
    measuredAt: '2026-12-29T07:00:00.000Z',
    inTargetRange: null,
    savedAt: '2026-12-29T09:00:00.000Z',
    updatedAt: '2026-12-29T09:00:01.000Z',
  }
  const store = createSavedReadingsStore({
    readings: { listReadings: async () => [], listImportedReadings: async () => [imported, { ...imported, id: 'c', inTargetRange: 'not_sure' }] },
    settings: { getSettings: async () => defaultHealthNumberSettings },
  }, noSavedReadingsSafeguards)
  const common = { marker: 'blood_pressure', measuredOn: '2026-12-29', savedAt: imported.savedAt, measuredAt: imported.measuredAt, changedAt: imported.updatedAt }
  expect((await store.load()).readings).toEqual([{ id: 'b', ...common, inTargetRange: null }, { id: 'c', ...common, inTargetRange: 'notSure' }])
})

it('the changes past scores follow are read before the readings, and only those of readings', async () => {
  const reads: string[] = []
  const change = (kind: ScoreChange['kind']): ScoreChange => ({ kind, day: '2026-12-20', token: kind })
  const store = createSavedReadingsStore(
    {
      readings: { listReadings: async () => (reads.push('readings'), []), listImportedReadings: async () => (reads.push('imported'), []) },
      settings: { getSettings: async () => (reads.push('settings'), defaultHealthNumberSettings) },
    },
    {
      ...noSavedReadingsSafeguards,
      readScoreChanges: async () => {
        await Promise.resolve()
        reads.push('changes')
        return (['weightDeleted', 'readingArrived', 'sleepCleared', 'readingDeleted'] as const).map(change)
      },
    },
  )
  expect((await store.load()).scoreChanges?.map(({ kind }) => kind)).toEqual(['readingArrived', 'readingDeleted'])
  expect(reads).toEqual(['changes', 'readings', 'imported', 'settings'])
})
