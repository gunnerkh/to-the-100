import type { HealthNumberRecord, ImportedReadingRecord } from '@tothe100/platform-storage'
import { noPastReadingsSafeguards } from './noSafeguardsTestHarness'
import { createPastReadingsStore, pastReadingsSections } from './pastReadings'

const record = (id: string, numberType: HealthNumberRecord['numberType'], change: Partial<HealthNumberRecord> = {}): HealthNumberRecord => ({
  id,
  numberType,
  value: 5,
  valueSecondary: null,
  unit: 'mmol/L',
  measuredOn: '2026-11-30',
  inTargetRange: 'yes',
  source: 'manual',
  dateSetOn: null,
  savedAt: '2026-11-30T10:00:00.000Z',
  updatedAt: '2026-11-30T10:00:00.000Z',
  ...change,
})

const imported = (id: string, measuredAt: string, change: Partial<ImportedReadingRecord> = {}): ImportedReadingRecord => ({
  id,
  numberType: 'blood_pressure',
  source: 'health',
  numbers: { value: 131, valueSecondary: 84 },
  measuredOn: measuredAt.slice(0, 10),
  measuredAt,
  inTargetRange: null,
  // Later than everything: the order goes by the time it was measured.
  savedAt: '2026-12-02T20:00:00.000Z',
  updatedAt: '2026-12-02T20:00:00.000Z',
  ...change,
})

const reads = (order: string[] = [], outcome: 'replaced' | 'deleted' | null = null, saved: ImportedReadingRecord[] = [], typed: HealthNumberRecord[] = []) => ({
  listReadings: async () => (order.push('readings'), typed),
  listImportedReadings: async () => (order.push('imported'), saved),
  whatBecameOf: async () => outcome,
})

describe('pastReadings', () => {
  it('always has the three sections, in order, and keeps the order of the readings', () => {
    const sections = pastReadingsSections({ records: [record('a', 'non_hdl_cholesterol'), record('b', 'hba1c'), record('c', 'fasting_glucose')], imported: [] })
    expect(sections.map(({ number, records }) => [number, records.map(({ id }) => id)])).toEqual([
      ['bloodPressure', []],
      ['bloodSugar', ['b', 'c']],
      ['cholesterol', ['a']],
    ])
  })

  it('one from the health app stands between the typed ones, by its date and then its time', () => {
    const typed = [record('evening', 'blood_pressure', { savedAt: '2026-11-30T19:00:00.000Z' }), record('morning', 'blood_pressure', { savedAt: '2026-11-30T07:00:00.000Z' }), record('old', 'blood_pressure', { measuredOn: '2026-11-01', savedAt: '2026-12-02T23:00:00.000Z' })]
    const sections = pastReadingsSections({ records: typed, imported: [imported('newest', '2026-12-01T06:00:00.000Z'), imported('noon', '2026-11-30T12:00:00.000Z')] })
    expect(sections[0]?.records.map(({ id }) => id)).toEqual(['newest', 'evening', 'noon', 'morning', 'old'])
  })

  it('two saved in different time zones stand by the times this phone shows', () => {
    // Saved in a zone where it was already the 3rd. Here both rows say 2 December.
    const evening = (hour: number) => new Date(2026, 11, 2, hour).toISOString()
    const abroad = imported('abroad', evening(21), { measuredOn: '2026-12-03' })
    const here = imported('here', evening(22), { measuredOn: '2026-12-02' })
    const typedNextDay = record('typed', 'blood_pressure', { measuredOn: '2026-12-03', savedAt: evening(20) })
    for (const both of [[abroad, here], [here, abroad]]) {
      expect(pastReadingsSections({ records: [typedNextDay], imported: both })[0]?.records.map(({ id }) => id)).toEqual(['typed', 'here', 'abroad'])
    }
  })

  it('reads the erase count before the readings (RF-131)', async () => {
    const order: string[] = []
    const store = createPastReadingsStore(reads(order), { ...noPastReadingsSafeguards, readHealthEraseCount: async () => (order.push('count'), 2) })
    expect(await store.load()).toEqual({ records: [], imported: [], healthEraseCount: 2 })
    expect(order).toEqual(['count', 'readings', 'imported'])
  })
})

describe('what became of an open reading (health-numbers 7.1)', () => {
  const open = imported('open', '2026-12-02T08:40:00.000Z')

  it('still saved, or deleted', async () => {
    expect(await createPastReadingsStore(reads(), noPastReadingsSafeguards).fateOf(open)).toEqual({ kind: 'saved' })
    expect(await createPastReadingsStore(reads([], 'deleted', [imported('b', '2026-12-02T09:00:00.000Z')]), noPastReadingsSafeguards).fateOf(open)).toEqual({ kind: 'deleted' })
  })

  it('replaced: by the same one from the other phone, else by the newest', async () => {
    const newest = imported('newest', '2026-12-02T09:00:00.000Z')
    const same = imported('same', '2026-12-02T08:40:30.000Z', { inTargetRange: 'yes' })
    expect(await createPastReadingsStore(reads([], 'replaced', [newest, same]), noPastReadingsSafeguards).fateOf(open)).toEqual({ kind: 'replaced', by: 'same' })
    expect(await createPastReadingsStore(reads([], 'replaced', [newest]), noPastReadingsSafeguards).fateOf(open)).toEqual({ kind: 'replaced', by: 'newest' })
    // The one that is newer can be typed.
    expect(await createPastReadingsStore(reads([], 'replaced', [], [record('typed', 'blood_pressure', { measuredOn: '2026-12-02' })]), noPastReadingsSafeguards).fateOf(open)).toEqual({ kind: 'replaced', by: 'typed' })
  })

  it('between midnight and 04:00 the one that is left counts, not the one on top of the list', async () => {
    const night = (hour: number, minute = 0) => new Date(2026, 11, 3, hour, minute).toISOString()
    // Both belong to the day of 2 December for the score, and the typed one is later.
    const onTop = imported('onTop', night(0, 30), { measuredOn: '2026-12-03', inTargetRange: 'yes' })
    const typed = record('typed', 'blood_pressure', { measuredOn: '2026-12-02', savedAt: night(1), updatedAt: night(1), dateSetOn: '2026-12-02' })
    expect(pastReadingsSections({ records: [typed], imported: [onTop] })[0]?.records[0]?.id).toBe('onTop')
    expect(await createPastReadingsStore(reads([], 'replaced', [onTop], [typed]), noPastReadingsSafeguards).fateOf(open)).toEqual({ kind: 'replaced', by: 'typed' })
  })

  it('one with an answer is never replaced', async () => {
    const store = createPastReadingsStore(reads([], 'replaced', [imported('newest', '2026-12-02T09:00:00.000Z')]), noPastReadingsSafeguards)
    expect(await store.fateOf({ ...open, inTargetRange: 'no' })).toEqual({ kind: 'deleted' })
  })
})
