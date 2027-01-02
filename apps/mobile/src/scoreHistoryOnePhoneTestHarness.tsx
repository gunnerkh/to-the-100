import { act, render } from '@testing-library/react-native'
import { currentScoringConfig, type PillarId } from '@tothe100/core-scoring'
import {
  addScoreChange,
  createPeriodicAnswersRepository,
  createScoreSnapshotRepository,
  readScoreChanges,
  type CheckInAnswers,
  type ScoreChangeKind,
  type ScoreSnapshotRecord,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { useCheckIn, useOnboarding, type CheckInContextValue } from './hooks'
import { emptyAnswers, emptyBaseline, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import type { ScoreSnapshotStoreDependencies } from './scoreSnapshots'

// For the score history tests (RF-223; scoring spec 8.1): one phone's own tables, over several starts of the app.

// Wednesday 2 December 2026. The review day is Sunday 29 November; setup finished on 20 November.
export const today = '2026-12-02'
export const yesterday = addDays(today, -1)
export const reviewDay = '2026-11-29'
export const at = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 15, 0)
export const options = { updatedAt: at(today).toISOString(), newId: newTestId }

// Smoke-free, Family and friends, Body and Alcohol from the setup answers; Food and Mood from the check-ins: 6 areas, the
// fewest for a score. Health adds Activity and Sleep.
export const six: Partial<OnboardingAnswers> = {
  profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: false },
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  alcohol: 'yes',
}
export const withHealth: Partial<OnboardingAnswers> = { ...six, healthConnection: 'connected' }
export const withoutHeight = { ...six, profile: { ...six.profile!, heightCm: null } }

export const dayAnswers: Partial<CheckInAnswers> = { mood: 3, drinks: 1, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }

type Phone = { steps: number | null; sleeps: boolean }
export type App = Awaited<ReturnType<typeof setUpAreasToAdd>>

export let db: SqlDatabase
export let phone: Phone
export let latest: CheckInContextValue | null = null
export let account: ReturnType<typeof useOnboarding> | null = null
// Every stored score offered to Home while today's is worked out.
export let offered: number[] = []
let open: (() => Promise<void>) | null = null

const Probe = () => {
  latest = useCheckIn()
  account = useOnboarding()
  if (latest.storedScore) offered.push(latest.storedScore.score)
  return null
}

export const settle = async (ticks = 14) => {
  for (let tick = 0; tick < ticks; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}
const close = async () => {
  await open?.()
  open = null
}

const healthApp = () => ({
  ...createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
  readDailySteps: async (range: { dateKeys: readonly string[] }) => range.dateKeys.map((date) => ({ date, steps: phone.steps })),
  readSleepSegments: async (range: { dateKeys: readonly string[] }) =>
    phone.sleeps
      ? range.dateKeys.map((date) => ({ start: new Date(`${addDays(date, -1)}T23:00:00`), end: new Date(`${date}T06:30:00`), kind: 'asleep' as const, sourceId: 'watch' }))
      : [],
})

type Start = { day?: string; now?: Date; stores?: Partial<ScoreSnapshotStoreDependencies>; prepare?: (app: App) => void; screens?: React.ReactNode; services?: AreasToAddSetup['services'] }

// One start of the app on the phone's database. The start before it is closed.
export const start = async ({ day = today, now = at(day), stores = {}, prepare = () => undefined, screens = null, services = {} }: Start = {}) => {
  await close()
  latest = null
  offered = []
  const app = await setUpAreasToAdd({ restartOn: db, now, storesScores: stores, services: { healthAdapter: healthApp(), ...services } })
  prepare(app)
  const view = await render(<app.Providers><Probe />{screens}</app.Providers>)
  open = async () => void (await view.unmount())
  await settle()
  return app
}
export const scoresOf = ({ scoreSnapshots }: App) => scoreSnapshots!

// A phone after setup, with check-ins for the 30 days up to `lastDay`.
export const setUp = async ({ answers = six, lastDay = today, seed }: { answers?: Partial<OnboardingAnswers>; lastDay?: string; seed?: (database: SqlDatabase) => Promise<void> } = {}) => {
  const app = await setUpAreasToAdd({ onboarding: answers })
  db = app.db
  for (let back = 39; back >= 0; back -= 1) {
    const day = addDays(today, -back)
    if (day <= lastDay) await app.checkIns.saveAnswers(day, dayAnswers, { ...options, updatedAt: at(day).toISOString() })
  }
  await seed?.(db)
}
// Changed while the app is closed, as its own screens store it.
export const changeAnswers = async (change: Partial<OnboardingAnswers>) => {
  const { answers } = (await db.getFirst<{ answers: string }>('SELECT answers FROM onboarding_state'))!
  await db.run('UPDATE onboarding_state SET answers = ?', [serializeAnswers({ ...parseAnswers(answers), ...change })])
}

export const scores = () => createScoreSnapshotRepository(db)
export const daysWithRow = async () => (await scores().listScoreSnapshots('2026-01-01', '2026-12-31')).map(({ day }) => day)
export const rowOf = async (day: string): Promise<ScoreSnapshotRecord> => {
  const row = (await scores().listScoreSnapshots(day, day))[0]
  if (!row) throw new Error(`no row for ${day}`)
  return row
}
export const areasOf = async (day: string) => Object.keys((await rowOf(day)).pillarFractions)
export const rowFromPhoneB = (day: string, areas: Partial<Record<PillarId, number>> = { food: 0.5, sleep: 0.5, activity: 1, mood: 1, body: 1, purpose: 1 }) =>
  scores().putSyncRecords([
    { id: `b-${day}`, updatedAt: options.updatedAt, deleted: false, deviceId: 'phone-b', day, score: 88, measuredCount: Object.keys(areas).length, configVersion: currentScoringConfig.version, pillarFractions: areas },
  ])
export const tombstonesOf = (day: string) => db.getAll('SELECT id FROM score_snapshots WHERE day = ? AND deleted = 1', [day])
export const deleted = (kind: ScoreChangeKind, day: string) => db.transaction((transaction) => addScoreChange(transaction, { kind, day }))
export const list = async () => (await readScoreChanges(db)).map(({ kind, day }) => `${kind} ${day}`)

export const typedWeight = (day: string) => (database: SqlDatabase) =>
  createPeriodicAnswersRepository(database).saveAnswer({ answerType: 'weight', answeredOn: day, value: 74, itemAnswers: null }, options)
export const purposeOn = (day: string, items: readonly [number, number] = [4, 4]) => (database: SqlDatabase) =>
  createPeriodicAnswersRepository(database).saveAnswer({ answerType: 'purpose', answeredOn: day, value: (items[0] + items[1]) / 2, itemAnswers: [...items] }, options)
// As a download stores it: no answer given on this phone.
export const purposePulled = (day: string, items: readonly [number, number] = [4, 4]) =>
  createPeriodicAnswersRepository(db).putSyncRecords([
    { id: newTestId(), updatedAt: options.updatedAt, deleted: false, deviceId: 'phone-b', answerType: 'purpose', answeredOn: day, value: (items[0] + items[1]) / 2, itemAnswers: [...items] },
  ])
// Storage puts it on the list in the same transaction.
export const deleteWeight = async (day: string) => {
  const weight = (await createPeriodicAnswersRepository(db).listAnswersOf(['weight'])).find(({ answeredOn }) => answeredOn === day)!
  await createPeriodicAnswersRepository(db).deleteAnswer(weight.id, { updatedAt: options.updatedAt })
}

// Holds the next call until released.
export const hold = <Args extends unknown[], Result>(call: (...args: Args) => Promise<Result>) => {
  let release = () => undefined as void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  return {
    release: () => release(),
    held: async (...args: Args) => {
      await gate
      return call(...args)
    },
  }
}

/** Call once at the top of the test file. */
export const setUpScoreHistoryTests = () => {
  beforeEach(async () => {
    phone = { steps: 6000, sleeps: true }
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(async () => {
    await close()
    jest.restoreAllMocks()
  })
}
