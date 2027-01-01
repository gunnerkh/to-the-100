import { act, render } from '@testing-library/react-native'
import type { StoredHealthReading } from '@tothe100/core-scoring'
import { addScoreChange, clearScoreChanges, createScoreSnapshotRepository, eraseHealthData, keepStoredScoreChanges, noteScoringAnswers, readHealthEraseCount, readScoreChanges, type SqlDatabase } from '@tothe100/platform-storage'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { useState } from 'react'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { SavedReadingsContext, useCheckIn, type CheckInContextValue, type SavedReadingsContextValue } from './hooks'
import { emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { noSavedReadings } from './savedReadings'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// Saved health readings in the score and its stored days (2h; scoring spec 6.5). Monday 30 November 2026, 15:00.
const today = '2026-11-30'
const yesterday = addDays(today, -1)
const noonOf = (day: number) => new Date(2026, 10, day, 12, 0).toISOString()

const reading = (change: Partial<StoredHealthReading> = {}): StoredHealthReading => ({
  id: 'pressure',
  marker: 'blood_pressure',
  measuredOn: '2026-11-20',
  savedAt: noonOf(30),
  inTargetRange: 'yes',
  ...change,
})

const ready = (readings: StoredHealthReading[], change: Partial<SavedReadingsContextValue['readings']> = {}): SavedReadingsContextValue => ({
  status: 'ready',
  isRead: true,
  readings: { ...noSavedReadings, readings, ...change },
  retry: () => undefined,
})
const unread = (status: 'loading' | 'error'): SavedReadingsContextValue => ({ status, isRead: false, readings: noSavedReadings, retry: () => undefined })

let db: SqlDatabase
let latest: CheckInContextValue | null = null
let setSaved: (value: SavedReadingsContextValue) => void = () => undefined
let ids = 0

const Probe = () => {
  latest = useCheckIn()
  return null
}

const settle = async () => {
  for (let tick = 0; tick < 12; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

const start = async (first: SavedReadingsContextValue, day = today) => {
  const at = new Date(`${day}T15:00:00`)
  const { store, Providers } = setUpCheckIn({
    now: at,
    onboarding: {
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
      tobacco: { ...emptyTobacco, status: 'never' },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
    },
    records: Array.from({ length: 40 }, (_, index) => checkInRecord(addDays(today, index - 39), { mood: 3, drinks: 1, goodGroups: ['fruit'], limitAnswer: false })),
    readHealthEraseCount: () => readHealthEraseCount(db),
  })
  store.scoreSnapshots = createScoreSnapshotStore(createScoreSnapshotRepository(db), {
    now: () => at,
    newId: () => `s-${(ids += 1)}`,
    noteScoringAnswers: (values, options) => noteScoringAnswers(db, values, options),
    scoreChanges: { read: () => readScoreChanges(db), keepStored: (seen) => keepStoredScoreChanges(db, seen), clear: (seen) => clearScoreChanges(db, seen) },
  })
  const App = () => {
    const [saved, set] = useState(first)
    setSaved = set
    return (
      <SavedReadingsContext.Provider value={saved}>
        <Providers>
          <Probe />
        </Providers>
      </SavedReadingsContext.Provider>
    )
  }
  const view = await render(<App />)
  await settle()
  return view
}

// The app opened on these days, so they have a row (one without stays empty, RF-223).
const openOn = async (saved: SavedReadingsContextValue, ...days: string[]) => {
  for (const day of days) await (await start(saved, day)).unmount()
}

const change = async (saved: SavedReadingsContextValue) => {
  await act(async () => setSaved(saved))
  await settle()
}

const healthNumbersOn = async (day: string) => {
  const row = (await createScoreSnapshotRepository(db).listScoreSnapshots(day, day))[0]
  return row ? (row.pillarFractions.healthNumbers ?? null) : 'no row'
}
const isMeasuredNow = () => latest?.score.status === 'ready' && latest.score.result.pillars.some(({ id, measured }) => id === 'healthNumbers' && measured)

beforeEach(async () => {
  latest = null
  db = await openAgreedDatabase()
})

it('a reading saved today with an earlier date counts today, and no earlier day, also after a restart', async () => {
  await openOn(ready([]), yesterday)
  const view = await start(ready([]))
  expect(await healthNumbersOn(today)).toBeNull()
  await change(ready([reading()]))
  expect(isMeasuredNow()).toBe(true)
  expect(await healthNumbersOn(today)).toBe(1)
  await view.unmount()
  await start(ready([reading()]))
  expect(await healthNumbersOn(yesterday)).toBeNull()
})

it('a "No" saved today takes the area away today; yesterday keeps it, also after a restart', async () => {
  const yes = reading({ savedAt: noonOf(21) })
  const no = reading({ id: 'newer', measuredOn: '2026-11-28', inTargetRange: 'no' })
  await openOn(ready([yes]), yesterday)
  const view = await start(ready([yes]))
  await change(ready([yes, no]))
  expect(isMeasuredNow()).toBe(false)
  expect(await healthNumbersOn(today)).toBeNull()
  await view.unmount()
  await start(ready([yes, no]))
  expect(await healthNumbersOn(yesterday)).toBe(1)
})

it('one from another phone that arrives late counts from the day it was saved there', async () => {
  await openOn(ready([]), '2026-11-27', '2026-11-28', yesterday)
  await start(ready([]))
  // Storage lists it when it is pulled.
  await addScoreChange(db, { kind: 'readingArrived', day: '2026-11-28' })
  await change(ready([reading({ savedAt: noonOf(28) })], { scoreChanges: await readScoreChanges(db) }))
  expect(await healthNumbersOn('2026-11-27')).toBeNull()
  expect(await healthNumbersOn('2026-11-28')).toBe(1)
  expect(await healthNumbersOn(yesterday)).toBe(1)
})

it('blood sugar left out today: today changes, yesterday stays', async () => {
  const sugar = reading({ marker: 'hba1c', savedAt: noonOf(21) })
  await openOn(ready([sugar]), yesterday)
  const view = await start(ready([sugar]))
  expect(await healthNumbersOn(today)).toBe(1)
  await change(ready([sugar], { bloodSugarLeftOut: true }))
  expect(await healthNumbersOn(today)).toBeNull()
  await view.unmount()
  await start(ready([sugar], { bloodSugarLeftOut: true }))
  expect(await healthNumbersOn(yesterday)).toBe(1)
})

it('no number while the readings load', async () => {
  await start(unread('loading'))
  expect(latest?.score.status).toBe('loading')
  await change(ready([reading()]))
  expect(isMeasuredNow()).toBe(true)
})

it('readings that could not be read: the other areas still show, nothing is stored until they are read', async () => {
  await openOn(ready([]), yesterday)
  await start(unread('error'))
  expect(latest?.score.status).toBe('ready')
  expect([await healthNumbersOn(yesterday), await healthNumbersOn(today)]).toEqual([null, 'no row'])
  await change(ready([reading({ savedAt: noonOf(21) })]))
  expect([await healthNumbersOn(yesterday), await healthNumbersOn(today)]).toEqual([1, 1])
})

it('readings read before a health erase store no score; those read after it do (RF-131)', async () => {
  await eraseHealthData(db, { at: noonOf(30), serverErasePending: false })
  await start(ready([reading()], { healthEraseCount: 0 }))
  expect(isMeasuredNow()).toBe(true)
  expect(await healthNumbersOn(today)).toBe('no row')
  await change(ready([], { healthEraseCount: await readHealthEraseCount(db) }))
  expect(await healthNumbersOn(today)).toBeNull()
})

// Outside the provider `useSavedReadings` is null, so the wrong order would leave every reading out of the score silently.
it('the app reads the saved readings above the check-in', () => {
  const layout = readFileSync(join(__dirname, 'app/_layout.tsx'), 'utf8')
  const opening = layout.indexOf('<SavedReadingsProvider')
  expect(opening).toBeGreaterThan(-1)
  expect(opening).toBeLessThan(layout.indexOf('<CheckInProvider'))
  expect(layout.indexOf('</SavedReadingsProvider>')).toBeGreaterThan(layout.indexOf('</CheckInProvider>'))
})
