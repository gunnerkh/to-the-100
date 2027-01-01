import { currentScoringConfig } from '@tothe100/core-scoring'
import type { ScoreChange, ScoreSnapshotRecord } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { createPastScoreWriter, type PastScorePass, type PastScoreWriterDependencies } from './pastScoreWriter'
import { noSavedReadings } from './savedReadings'
import { scoreForDay, type DayScoringSources, type ScoreSnapshotStore } from './scoreSnapshots'

// The order of one pass and what it reads late, without React. The rows themselves: the scoreHistory tests.

const today = '2026-12-02'
const yesterday = addDays(today, -1)
const threeDaysAgo = addDays(today, -3)

const records = Array.from({ length: 30 }, (_, index) => checkInRecord(addDays(today, index - 29), { mood: 3, drinks: 1, goodGroups: ['vegetables'], limitAnswer: false }))
const sources: Omit<DayScoringSources, 'records'> = {
  answers: {
    ...emptyAnswers,
    alcohol: 'yes',
    profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: false },
    tobacco: { ...emptyTobacco, status: 'never' },
    baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
  },
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: null,
  tobaccoRow: null,
  readings: null,
  setupDay: '2026-11-01',
}
const weightDeleted: ScoreChange = { kind: 'weightDeleted', day: today, token: 't' }

const rowOn = (day: string): ScoreSnapshotRecord => ({
  id: day, day, score: 41, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { mood: 0.1 }, updatedAt: 't',
})

type Watched = 'save' | 'saveShown' | 'clearChanges' | 'keepStoredChanges' | 'isWeightDeletionWaiting' | 'noteAnswers'
type FakeStore = Omit<ScoreSnapshotStore, Watched> & jest.Mocked<Pick<ScoreSnapshotStore, Watched>>
const watch = <Name extends Watched>(call: (...args: Parameters<ScoreSnapshotStore[Name]>) => ReturnType<ScoreSnapshotStore[Name]>) =>
  jest.fn<ReturnType<ScoreSnapshotStore[Name]>, Parameters<ScoreSnapshotStore[Name]>>(call)

const gate = () => {
  let open = () => undefined as void
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open: () => open(), opened }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

const setUp = () => {
  const log: string[] = []
  const store: FakeStore = {
    save: watch<'save'>(async (day) => {
      log.push(`save ${day}`)
      return 'updated'
    }),
    saveShown: watch<'saveShown'>(async () => {
      log.push('today')
      return 'updated'
    }),
    clearChanges: watch<'clearChanges'>(async () => void log.push('clear the list')),
    keepStoredChanges: watch<'keepStoredChanges'>(async () => []),
    isWeightDeletionWaiting: watch<'isWeightDeletionWaiting'>(async () => false),
    noteAnswers: watch<'noteAnswers'>(async () => ({})),
    remove: async () => 'removed',
    rowFor: async (day) => rowOn(day),
    isOwnRow: async () => true,
    latestRow: async () => null,
    scoresBetween: async () => new Map(),
    earliestDay: async () => null,
    eraseFloorDay: async () => null,
    hasFinishedFirstPull: async () => true,
    onFirstPullFinished: () => () => undefined,
    requestFirstPull: () => undefined,
    pastDaysFloor: async () => ({ canWrite: true, floorDay: null }),
    clearedNights: async () => ({ changes: [], cleared: [] }),
    answeredDays: async () => [],
    isBehindSetupCopy: async () => false,
  }
  // What the hook's refs hold, changed by a test while a pass waits.
  const now = { saved: null as ReturnType<PastScoreWriterDependencies['savedNow']>, pulls: 0, writes: Promise.resolve(), isMounted: true, weightReads: Promise.resolve(), weightReadLoad: 1 }
  const askForYesterday = jest.fn()
  const onWeeklyRead = jest.fn(() => void log.push('weekly score'))
  const writer = createPastScoreWriter({
    savedNow: () => now.saved,
    endedPulls: () => now.pulls,
    localWrites: () => now.writes,
    isMounted: () => now.isMounted,
    weightReads: () => now.weightReads,
    weightReadLoad: () => now.weightReadLoad,
    askForYesterday,
    onWeeklyRead,
  })
  const readWeight = jest.fn(async () => void log.push('clear older weights'))
  const result = scoreForDay(today, { ...sources, records })
  const pass = (change: Partial<PastScorePass> = {}) =>
    writer.run({
      snapshotStore: store,
      store: { loadDays: async () => records },
      day: today,
      result,
      records,
      sources,
      guard: {},
      loadCount: 1,
      isWeeklySettled: true,
      pullsInWeekly: 0,
      takeAnsweredFrom: undefined,
      reviewDay: threeDaysAgo,
      weeklyKey: `1|${threeDaysAgo}`,
      readWeight,
      ...change,
    })
  return { log, store, now, writer, pass, askForYesterday, onWeeklyRead, readWeight }
}

beforeEach(() => void jest.spyOn(console, 'warn').mockImplementation(() => undefined))
afterEach(() => void jest.restoreAllMocks())

it('past days, today, the list, the weekly score, then the older weights; once per load', async () => {
  const { log, store, pass } = setUp()
  store.keepStoredChanges.mockResolvedValue([weightDeleted])
  pass()
  await settle()
  const first = [`save ${yesterday}`, 'today', 'clear the list', 'weekly score', 'clear older weights']
  expect(log).toEqual(first)
  store.keepStoredChanges.mockResolvedValue([])
  pass()
  await settle()
  expect(log).toEqual([...first, 'today', 'clear the list', 'weekly score'])
})

it('the readings are replaced in the middle of a pass: nothing more is written, and yesterday is asked for again', async () => {
  const { log, store, now, pass, askForYesterday, readWeight } = setUp()
  now.saved = { status: 'ready', readings: noSavedReadings }
  const noted = gate()
  store.noteAnswers.mockImplementationOnce(async () => {
    await noted.opened
    return {}
  })
  pass({ sources: { ...sources, readings: noSavedReadings } })
  await settle()
  const newer = { ...noSavedReadings }
  now.saved = { status: 'ready', readings: newer }
  noted.open()
  await settle()
  expect(log).toEqual(['weekly score'])
  expect(askForYesterday).toHaveBeenCalledTimes(1)
  expect(readWeight).not.toHaveBeenCalled()
  pass({ sources: { ...sources, readings: newer } })
  await settle()
  expect(log.slice(1)).toEqual([`save ${yesterday}`, 'today', 'clear the list', 'weekly score', 'clear older weights'])
})

it('a day answered again while it is written stays pending', async () => {
  const { log, store, writer, pass } = setUp()
  pass()
  await settle()
  log.length = 0
  const saved = gate()
  store.save.mockImplementationOnce(async (day) => {
    await saved.opened
    log.push(`save ${day}`)
    return 'updated'
  })
  writer.markAnswered(threeDaysAgo)
  pass()
  await settle()
  writer.markAnswered(threeDaysAgo)
  saved.open()
  await settle()
  pass()
  await settle()
  pass()
  await settle()
  expect(log.filter((line) => line.startsWith('save'))).toEqual([`save ${threeDaysAgo}`, `save ${threeDaysAgo}`])
})

it('the first full download ends while a pass waits: it writes only today, and the next one yesterday', async () => {
  const { log, store, now, pass } = setUp()
  const shown = gate()
  store.saveShown.mockImplementationOnce(async () => {
    await shown.opened
    return 'updated'
  })
  pass({ isWeeklySettled: false })
  pass()
  await settle()
  now.pulls = 1
  shown.open()
  await settle()
  expect(log.filter((line) => line.startsWith('save'))).toEqual([])
  pass({ pullsInWeekly: 1 })
  await settle()
  expect(log.filter((line) => line.startsWith('save'))).toEqual([`save ${yesterday}`])
})

it.each([
  ['a past day', 'save', 1],
  ["today's score, after the past days", 'saveShown', 2],
] as const)('the agreement refuses %s: the list and the older weights stay, and the answered day is written in the next pass', async (_name, refusedAt, timesSaved) => {
  const { log, store, writer, pass, readWeight } = setUp()
  store.keepStoredChanges.mockResolvedValue([weightDeleted])
  writer.markAnswered(threeDaysAgo)
  store[refusedAt].mockResolvedValueOnce('refused')
  pass()
  await settle()
  expect(store.clearChanges).not.toHaveBeenCalled()
  expect(readWeight).not.toHaveBeenCalled()
  pass()
  await settle()
  expect(log.filter((line) => line === `save ${threeDaysAgo}`)).toHaveLength(timesSaved)
  expect(log.slice(-3)).toEqual(['clear the list', 'weekly score', 'clear older weights'])
})

it('the older weights stay while past days fail, while a deleted weight waits, and once the app closed', async () => {
  const { store, now, pass, readWeight, onWeeklyRead } = setUp()
  store.save.mockRejectedValueOnce(new Error('disk full'))
  pass()
  await settle()
  store.isWeightDeletionWaiting.mockResolvedValueOnce(true)
  pass()
  await settle()
  expect(onWeeklyRead).toHaveBeenCalledTimes(2)
  // Closed while the pass runs.
  pass()
  now.isMounted = false
  await settle()
  expect(onWeeklyRead).toHaveBeenCalledTimes(2)
  expect(readWeight).not.toHaveBeenCalled()
  now.isMounted = true
  pass()
  await settle()
  expect(readWeight).toHaveBeenCalledTimes(1)
  expect(readWeight).toHaveBeenCalledWith(true)
})

it('past days are scored after the answers being saved by then, and `settled` waits for all of it', async () => {
  const { log, store, now, writer, pass } = setUp()
  const noted = gate()
  store.noteAnswers.mockImplementationOnce(async () => {
    await noted.opened
    return {}
  })
  pass()
  await settle()
  const saving = gate()
  now.writes = saving.opened.then(() => void log.push('answer saved'))
  void writer.settled().then(() => log.push('settled'))
  noted.open()
  await settle()
  expect(log).toEqual([])
  saving.open()
  await settle()
  expect(log.slice(0, 3)).toEqual(['answer saved', `save ${yesterday}`, 'today'])
  expect(log).toContain('settled')
})

it('the review day has a score from older rules: worked out once, and again in the pass that follows a deletion', async () => {
  const { store, pass, onWeeklyRead } = setUp()
  store.rowFor = async (day) => ({ ...rowOn(day), configVersion: 'older' })
  const loadDays = jest.fn(async (_days: readonly string[]) => records)
  const timesWorkedOut = () => loadDays.mock.calls.filter(([days]) => days.at(-1) === threeDaysAgo).length
  pass({ store: { loadDays } })
  await settle()
  pass({ store: { loadDays } })
  await settle()
  expect(timesWorkedOut()).toBe(1)
  store.keepStoredChanges.mockResolvedValue([weightDeleted])
  pass({ store: { loadDays } })
  await settle()
  expect(onWeeklyRead).toHaveBeenCalledTimes(3)
  expect(timesWorkedOut()).toBe(2)
})

it('the first weight reading starts and ends late: older weights are cleared only after it', async () => {
  const { now, pass, onWeeklyRead, readWeight } = setUp()
  now.weightReadLoad = 0
  const firstReading = gate()
  pass()
  now.weightReadLoad = 1
  now.weightReads = firstReading.opened
  await settle()
  expect(onWeeklyRead).toHaveBeenCalledTimes(1)
  expect(readWeight).not.toHaveBeenCalled()
  firstReading.open()
  await settle()
  expect(readWeight).toHaveBeenCalledTimes(1)
  expect(readWeight).toHaveBeenCalledWith(true)
})
