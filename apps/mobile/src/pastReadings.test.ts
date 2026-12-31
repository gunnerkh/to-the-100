import type { HealthNumberRecord } from '@tothe100/platform-storage'
import { noPastReadingsSafeguards } from './noSafeguardsTestHarness'
import { createPastReadingsStore, pastReadingsSections } from './pastReadings'

const record = (id: string, numberType: HealthNumberRecord['numberType']): HealthNumberRecord => ({
  id,
  numberType,
  value: 5,
  valueSecondary: null,
  unit: 'mmol/L',
  measuredOn: '2026-11-30',
  inTargetRange: 'yes',
  source: 'manual',
  dateSetOn: null,
  savedAt: 't',
  updatedAt: 't',
})

describe('pastReadings', () => {
  it('always has the three sections, in order, and keeps the order of the readings', () => {
    const sections = pastReadingsSections([record('a', 'non_hdl_cholesterol'), record('b', 'hba1c'), record('c', 'fasting_glucose')])
    expect(sections.map(({ number, records }) => [number, records.map(({ id }) => id)])).toEqual([
      ['bloodPressure', []],
      ['bloodSugar', ['b', 'c']],
      ['cholesterol', ['a']],
    ])
  })

  it('reads the erase count before the readings (RF-131)', async () => {
    const order: string[] = []
    const store = createPastReadingsStore(
      { listReadings: async () => (order.push('readings'), []) },
      { ...noPastReadingsSafeguards, readHealthEraseCount: async () => (order.push('count'), 2) },
    )
    expect(await store.load()).toEqual({ records: [], healthEraseCount: 2 })
    expect(order).toEqual(['count', 'readings'])
  })
})
