import { act, render, screen } from '@testing-library/react-native'
import { eraseHealthData } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { isDeepStrictEqual } from 'node:util'
import { useState, type ReactNode } from 'react'
import {
  createHealthWeightRepository,
  createScoreSnapshotRepository,
  createSyncOutboxRepository,
  readHealthEraseCount,
  type CheckInRecord,
  type ScoreSnapshotRepository,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { Text } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { currentScoringConfig } from '@tothe100/core-scoring'
import { emptySnapshot, OnboardingContext, useCheckIn, useOnboarding, WeeklyReviewContext, type CheckInContextValue } from './hooks'
import type { WeeklyReviewContextValue } from './hooks/useWeeklyReview'
import type { WeeklyScoringData } from './weeklyReviewScore'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { CheckInProvider } from './components'
import { createFakeHealthAdapter, createFakeServices, OnboardingTestProviders } from './onboardingTestHarness'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// RF-23 PR C: the check-in saves the daily score after each recalculation and scores past days again (scoring spec 8.1).
// The rows are data only; nothing on screen reads them yet.

const today = '2026-11-30'
const yesterday = addDays(today, -1)
// The 7-day window (23-29 Nov): setUpCheckIn's onboarding finished on 20 Nov, before all of it.
const pastDays = [-7, -6, -5, -4, -3, -2, -1].map((back) => addDays(today, back))

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: false },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
// setUpCheckIn stores a drinker unless told otherwise.
const answers: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes', ...onboarding }

const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) => {
  const day = addDays(today, index - 39)
  return checkInRecord(day, { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false })
})

let latest: CheckInContextValue | null = null
const Probe = () => {
  latest = useCheckIn()
  return <Text testID="probe">{latest.score.status}</Text>
}

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let ids = 0

// The Health import floor the store reads (appSync's `healthImportFloor`), changed by a test's erase.
let floor: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
// Saves that fail (a full disk): day → how many more times; Infinity until cleared.
let failingSaves = new Map<string, number>()
// Runs just before a save reaches the database (an erase that commits at that moment).
let beforeSave: ((day: string) => Promise<void>) | null = null
// "Delete my health information" ran: the check-in reloads from scratch (MF-21).
let eraseListeners = new Set<() => Promise<void>>()
// This phone's first full pull (appSync's `hasFinishedFirstPull`), changed by a test.
let pulled = true

// The weekly review context, set by a test (null: no review provider, as in the other tests).
let setWeekly: ((value: WeeklyReviewContextValue | null) => void) | null = null
const WeeklyHost = ({ initial, children }: { initial: WeeklyReviewContextValue | null; children: ReactNode }) => {
  const [value, setValue] = useState(initial)
  setWeekly = setValue
  return value ? <WeeklyReviewContext.Provider value={value}>{children}</WeeklyReviewContext.Provider> : <>{children}</>
}
const weeklyValue = (status: WeeklyReviewContextValue['status'], data: WeeklyScoringData) =>
  ({ status, data: { ...emptySnapshot, weeks: data.weeks, periodic: data.periodic, healthWeights: data.healthWeights ?? [] } }) as unknown as WeeklyReviewContextValue

// The onboarding answers' own erase count, which a test can keep behind the check-in's.
const AnswersEraseCount = ({ count, children }: { count: number | undefined; children: ReactNode }) => {
  const value = useOnboarding()
  return <OnboardingContext.Provider value={{ ...value, answersHealthEraseCount: count }}>{children}</OnboardingContext.Provider>
}

const mount = async (setup: CheckInSetup = {}, { weekly = null, answersCount }: { weekly?: WeeklyReviewContextValue | null; answersCount?: number } = {}) => {
  const harness = setUpCheckIn({ onboarding, records: [...seeded], ...setup })
  const base = createScoreSnapshotStore(repository, {
    now: () => new Date(2026, 10, 30, 15, 0),
    newId: () => `s-${(ids += 1)}`,
    deviceId: 'phone-a',
    readHealthImportFloor: async () => floor,
    hasFinishedFirstPull: async () => pulled,
  })
  const reachDatabase = async (day: string) => {
    await beforeSave?.(day)
    const left = failingSaves.get(day) ?? 0
    if (left > 0) {
      failingSaves.set(day, left - 1)
      throw new Error('disk full')
    }
  }
  harness.store.scoreSnapshots = {
    ...base,
    save: async (day, result, guard) => {
      await reachDatabase(day)
      return base.save(day, result, guard)
    },
    saveShown: async (day, ...shown) => {
      await reachDatabase(day)
      return base.saveShown(day, ...shown)
    },
  }
  harness.store.healthEraseCount = await readHealthEraseCount(db)
  harness.store.onHealthErased = (listener) => {
    // The app opens a new store for the reload, with the count from after the erase.
    const reload = async () => {
      harness.store.healthEraseCount = await readHealthEraseCount(db)
      listener()
    }
    eraseListeners.add(reload)
    return () => eraseListeners.delete(reload)
  }
  const view = await render(
    <WeeklyHost initial={weekly}>
      {answersCount === undefined ? (
        <harness.Providers>
          <Probe />
        </harness.Providers>
      ) : (
        <OnboardingTestProviders repository={harness.repository} services={createFakeServices({ now: () => new Date(2026, 10, 30, 15, 0) })}>
          <AnswersEraseCount count={answersCount}>
            <CheckInProvider openStore={async () => harness.store}>
              <Probe />
            </CheckInProvider>
          </AnswersEraseCount>
        </OnboardingTestProviders>
      )}
    </WeeklyHost>,
  )
  return { ...harness, view }
}

// Lets the providers' loads and the writer's queue run. Database reads stay outside act: async waitFor callbacks overlap.
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
const until = async (check: () => Promise<boolean>) => {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    if (await check()) return
    await settle()
  }
  throw new Error('timed out waiting for the score rows')
}

const rowsFrom = async (fromDay: string) => repository.listScoreSnapshots(fromDay, today)
const stored = (row: { score: number; measuredCount: number; configVersion: string; pillarFractions: object }) => ({
  score: row.score,
  measuredCount: row.measuredCount,
  configVersion: row.configVersion,
  pillarFractions: row.pillarFractions,
})
const outboxSize = async () => (await createSyncOutboxRepository(db).peek(500)).filter((entry) => entry.table === 'score_snapshots').length

const sourcesWith = (records: readonly CheckInRecord[]): DayScoringSources => ({
  answers,
  records,
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: null,
  tobaccoRow: null,
  readings: null,
  setupDay: '2026-11-20',
})

// Past days have a row only when the app was opened on them (RF-223). As the app saved them then:
const seedPastDays = async (days: readonly string[] = pastDays) => {
  for (const day of days) {
    await repository.saveScoreSnapshot(day, toScoreSnapshotInput(scoreForDay(day, sourcesWith(seeded))), { updatedAt: 't', newId: () => `seed-${day}`, deviceId: 'phone-a' })
  }
}
// With a number their data doesn't give, so a test sees which of them were scored again.
const staleScore = 41
const seedStaleDays = async (days: readonly string[] = pastDays, pillarFractions: Record<string, number> = { mood: 0.1 }) => {
  for (const day of days) {
    await repository.saveScoreSnapshot(day, { score: staleScore, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions }, { updatedAt: 't', newId: () => `seed-${day}`, deviceId: 'phone-a' })
  }
}
const daysScoredAgain = async () => (await rowsFrom(pastDays[0]!)).filter(({ day, score }) => day !== today && score !== staleScore).map(({ day }) => day)

beforeEach(async () => {
  ids = 0
  latest = null
  floor = { canReadHealth: true, healthImportSince: null }
  failingSaves = new Map()
  beforeSave = null
  eraseListeners = new Set()
  pulled = true
  setWeekly = null
  db = await openAgreedDatabase()
  repository = createScoreSnapshotRepository(db)
})

describe('a weight from the health app that was deleted (2i)', () => {
  it("closed before the score was worked out again: the next start takes Body out of today's row", async () => {
    // No weight typed in setup, so Body comes from the health app's weight only.
    const setup: CheckInSetup = { onboarding: { ...onboarding, profile: { ...onboarding.profile!, weightKg: null } } }
    const weights = createHealthWeightRepository(db)
    // Two weeks with strength days: a seventh area, so there is still a score without Body (RF-223: none leaves the old row).
    const weeks = [-20, -13].map((back) => ({
      id: `week${back}`, weekStart: addDays(today, back), socialDays: null, callShare: null, strengthDays: 2, sittingHours: null, tvHours: null, cigarettes: null, completedAt: 't', updatedAt: 't',
    }))
    const weekly = async () => weeklyValue('ready', { weeks, periodic: [], healthWeights: (await weights.load()).weights })
    const bodyToday = async () => (await rowsFrom(today))[0]?.pillarFractions.body
    const day = addDays(today, -10)
    const reading = { weights: [{ day, kg: 70 }], fromDay: addDays(today, -29), toDay: today, isAllowed: true }
    await weights.settleReading(reading, { today, arePastDaysSaved: true, updatedAt: '2026-11-30T14:00:00.000Z', newId: () => 'w-1' })

    const first = await mount(setup, { weekly: await weekly() })
    await until(async () => typeof (await bodyToday()) === 'number')
    await first.view.unmount()

    expect(await weights.deleteWeight(day, { updatedAt: '2026-11-30T14:30:00.000Z' })).toBe(true)
    // The app closed here: the saved row still has Body.
    expect(typeof (await bodyToday())).toBe('number')

    await mount(setup, { weekly: await weekly() })
    await until(async () => typeof (await bodyToday()) !== 'number')
    expect((await rowsFrom(today))[0]?.measuredCount).toBe(6)
  })
})

describe('the score writer in the check-in', () => {
  it("saves today's row from the score Home shows, and none for the past days without a row", async () => {
    await mount()
    await until(async () => (await rowsFrom(today)).length === 1)
    for (let tick = 0; tick < 10; tick += 1) await settle()
    const score = latest!.score
    if (score.status !== 'ready') throw new Error('score not ready')
    expect(score.result.score).not.toBeNull()
    expect((await rowsFrom(today)).map(stored)).toEqual([toScoreSnapshotInput(score.result)])
    expect(await db.getAll('SELECT day FROM score_snapshots')).toEqual([{ day: today }])
  })

  it('queues nothing more when the app opens again with nothing changed (yesterday is scored again, unchanged)', async () => {
    await seedPastDays()
    const first = await mount()
    await until(async () => (await rowsFrom(pastDays[0]!)).length === 8)
    const queued = await outboxSize()
    expect(queued).toBe(8)
    await first.view.unmount()

    await mount()
    await until(async () => screen.queryByText('ready') !== null)
    // Let the writer's queue run.
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect(await outboxSize()).toBe(queued)
    expect(await db.getAll('SELECT id FROM score_snapshots')).toHaveLength(8)
  })

  it('"No or rarely" chosen after a week of drinks: no stored day changes, yesterday (scored again) and today included', async () => {
    await seedPastDays()
    const first = await mount()
    await until(async () => (await rowsFrom(pastDays[0]!)).length === 8)
    const before = (await rowsFrom(pastDays[0]!)).map(stored)
    const queued = await outboxSize()
    await first.view.unmount()

    await mount({ onboarding: { ...onboarding, alcohol: 'noOrRarely' } })
    await until(async () => screen.queryByText('ready') !== null)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect((await rowsFrom(pastDays[0]!)).map(stored)).toEqual(before)
    expect(await outboxSize()).toBe(queued)
  })

  it("rewrites yesterday's row when an answer is saved for yesterday", async () => {
    await seedPastDays()
    const { store } = await mount()
    await until(async () => (await rowsFrom(pastDays[0]!)).length === 8)
    const before = (await rowsFrom(yesterday)).find((row) => row.day === yesterday)!

    await act(async () => latest!.answer(yesterday, { mood: 1, drinks: 9 }))
    const rowYesterday = async () => (await repository.listScoreSnapshots(yesterday, yesterday))[0]!
    await until(async () => !isDeepStrictEqual(stored(await rowYesterday()), stored(before)))
    const after = await rowYesterday()
    expect(stored(after)).toEqual(toScoreSnapshotInput(scoreForDay(yesterday, sourcesWith(store.records))))
    expect(stored(after)).not.toEqual(stored(before))
    expect(after.id).toBe(before.id)
  })

  it('never rewrites a past row from an older scoring config, even when that day gets an answer', async () => {
    await repository.saveScoreSnapshot(yesterday, { score: 40, measuredCount: 6, configVersion: 'v0', pillarFractions: { sleep: 0.5 } }, { updatedAt: 't', newId: () => 'old' })
    await mount()
    await until(async () => (await rowsFrom(today)).length === 1)
    await act(async () => latest!.answer(yesterday, { mood: 1 }))
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect(await repository.listScoreSnapshots(yesterday, yesterday)).toMatchObject([{ id: 'old', score: 40, configVersion: 'v0' }])
    expect((await rowsFrom(pastDays[0]!)).map((row) => row.day)).toEqual([yesterday, today])
  })

  it('writes nothing without the health-data consent (no score is calculated)', async () => {
    await mount({ consent: false })
    await until(async () => screen.queryByText('noConsent') !== null)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect(await db.getAll('SELECT id FROM score_snapshots')).toEqual([])
  })

  it('writes nothing while the score is still being built (fewer than 6 areas)', async () => {
    await mount({ onboarding: {}, records: [] })
    await until(async () => screen.queryByText('ready') !== null)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await db.getAll('SELECT id FROM score_snapshots')).toEqual([])
  })

  it("after \"Delete my health information\", writes no row for a day on or before the floor's day; only today's", async () => {
    await seedPastDays()
    await mount()
    await until(async () => (await rowsFrom(pastDays[0]!)).length === 8)
    // The erase this morning: rows gone, the floor moves to today. The check-ins are left in the memory store on purpose:
    // the worst case, where something is still there to rescore.
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 30, 9, 0).toISOString() }
    await eraseHealthData(db, { at: floor.healthImportSince!, serverErasePending: false })
    expect(await db.getAll('SELECT id FROM score_snapshots WHERE deleted = 0')).toEqual([])
    await act(async () => void (await Promise.all([...eraseListeners].map((listener) => listener()))))
    await until(async () => (await rowsFrom(today)).length === 1)
    for (let tick = 0; tick < 10; tick += 1) await settle()
    expect((await rowsFrom(pastDays[0]!)).map((row) => row.day)).toEqual([today])
  })

  // RF-131: the scores are worked out from Health and answers read before the erase.
  it('an erase between two past days being written: no day after it is stored, today included, until the reload', async () => {
    floor = { canReadHealth: true, healthImportSince: null }
    await seedPastDays()
    // Two past days wait for the weekly answers.
    const weekly: WeeklyScoringData = { weeks: [], periodic: [] }
    await mount({}, { weekly: weeklyValue('loading', weekly) })
    await until(async () => (await rowsFrom(today)).length === 1)
    await act(async () => latest!.answer(pastDays[2]!, { mood: 1, drinks: 9 }))
    await act(async () => latest!.answer(yesterday, { mood: 1, drinks: 9 }))
    for (let tick = 0; tick < 5; tick += 1) await settle()
    const written: string[] = []
    let isErased = false
    beforeSave = async (day) => {
      written.push(day)
      if (day !== pastDays[2] || isErased) return
      isErased = true
      await eraseHealthData(db, { at: new Date(2026, 10, 30, 9, 0).toISOString(), serverErasePending: false })
    }
    await act(async () => setWeekly!(weeklyValue('ready', weekly)))
    await until(async () => written.includes(today))
    for (let tick = 0; tick < 5; tick += 1) await settle()
    // Yesterday was next; the erase removed its row, and nothing brings it back.
    expect(await rowsFrom(pastDays[0]!)).toEqual([])
    expect(await outboxSize()).toBe(0)

    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 30, 9, 0).toISOString() }
    await act(async () => void (await Promise.all([...eraseListeners].map((listener) => listener()))))
    await until(async () => (await rowsFrom(today)).length === 1)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect((await rowsFrom(pastDays[0]!)).map((row) => row.day)).toEqual([today])
  })

  it.each([
    ['read before the erase: nothing worked out from them is stored', 0, []],
    ['read after it: the score is stored', 1, [today]],
  ])('the check-in loaded after an erase, with onboarding answers %s', async (_name, answersCount, days) => {
    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 30, 9, 0).toISOString() }
    await eraseHealthData(db, { at: floor.healthImportSince!, serverErasePending: false })
    const written: string[] = []
    beforeSave = async (day) => void written.push(day)
    await mount({}, { answersCount })
    await until(async () => written.includes(today))
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect((await rowsFrom(pastDays[0]!)).map((row) => row.day)).toEqual(days)
  })

  it('an erase while Apple Health or Health Connect is being read: nothing worked out from that read is stored', async () => {
    const granted = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] } as const
    const health = createFakeHealthAdapter('android', granted)
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    let isReading = false
    const written: string[] = []
    beforeSave = async (day) => void written.push(day)
    await mount({
      onboarding: { ...onboarding, healthConnection: 'connected' },
      services: {
        healthAdapter: {
          ...health,
          readDailySteps: async (range) => {
            isReading = true
            await released
            return health.readDailySteps(range)
          },
        },
      },
    })
    await until(async () => isReading)
    await eraseHealthData(db, { at: new Date(2026, 10, 30, 9, 0).toISOString(), serverErasePending: false })
    release()
    await until(async () => written.includes(today))
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect(await rowsFrom(pastDays[0]!)).toEqual([])
    expect(await outboxSize()).toBe(0)
  })

  it('with an erase three days ago, only days after it are scored again; with the floor unknown (offline), none', async () => {
    await seedStaleDays()
    const answerPastDays = async () => {
      for (const day of [addDays(today, -4), addDays(today, -3), addDays(today, -2)]) await act(async () => latest!.answer(day, { mood: 1 }))
      for (let tick = 0; tick < 10; tick += 1) await settle()
    }
    floor = { canReadHealth: false, reason: 'offline' }
    const first = await mount()
    await until(async () => (await rowsFrom(today)).length === 1)
    await answerPastDays()
    expect(await daysScoredAgain()).toEqual([])
    await first.view.unmount()

    floor = { canReadHealth: true, healthImportSince: new Date(2026, 10, 27, 12, 0).toISOString() }
    await mount()
    await until(async () => screen.queryByText('ready') !== null)
    await answerPastDays()
    expect(await daysScoredAgain()).toEqual([addDays(today, -2), yesterday])
  })

  it('writes only today while the weekly answers load; then an answered past day, with them counted', async () => {
    await seedStaleDays()
    const weekly: WeeklyScoringData = { weeks: [], periodic: [{ id: 'p', answerType: 'purpose', answeredOn: addDays(today, -12), value: 4, itemAnswers: null, updatedAt: 't' }] }
    const answered = addDays(today, -3)
    const { store } = await mount({}, { weekly: weeklyValue('loading', weekly) })
    await until(async () => (await rowsFrom(today)).length === 1)
    await act(async () => latest!.answer(answered, { mood: 1, drinks: 9 }))
    for (let tick = 0; tick < 10; tick += 1) await settle()
    expect(await daysScoredAgain()).toEqual([])

    await act(async () => setWeekly!(weeklyValue('ready', weekly)))
    await until(async () => (await daysScoredAgain()).length === 2)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    expect(await daysScoredAgain()).toEqual([answered, yesterday])
    const withWeekly = { ...sourcesWith(store.records), weekly }
    for (const day of [answered, yesterday]) {
      const row = (await repository.listScoreSnapshots(day, day))[0]!
      expect(stored(row)).toEqual(toScoreSnapshotInput(scoreForDay(day, withWeekly)))
      // Purpose is measured only from the weekly answer.
      expect(row.pillarFractions).toHaveProperty('purpose')
    }
    // With the answer given while the weekly answers were loading.
    expect(stored((await repository.listScoreSnapshots(answered, answered))[0]!)).not.toEqual(
      toScoreSnapshotInput(scoreForDay(answered, { ...sourcesWith(seeded), weekly })),
    )
  })

  it("saves today when a past day's write fails, and the next load writes the past day", async () => {
    await seedStaleDays()
    // Yesterday fails for the whole first load, retries included.
    failingSaves = new Map([[yesterday, Infinity]])
    const first = await mount()
    await until(async () => (await rowsFrom(today)).length === 1)
    for (let tick = 0; tick < 10; tick += 1) await settle()
    expect(await daysScoredAgain()).toEqual([])
    await first.view.unmount()
    failingSaves.clear()

    await mount()
    await until(async () => (await daysScoredAgain()).length === 1)
    expect(stored((await repository.listScoreSnapshots(yesterday, yesterday))[0]!)).toEqual(toScoreSnapshotInput(scoreForDay(yesterday, sourcesWith(seeded))))
  })

  it('keeps an answered past day pending when its write fails, and writes it on the next recalculation', async () => {
    await seedPastDays()
    const { store } = await mount()
    await until(async () => (await rowsFrom(pastDays[0]!)).length === 8)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    failingSaves = new Map([[yesterday, 1]])
    await act(async () => latest!.answer(yesterday, { mood: 1, drinks: 9 }))
    for (let tick = 0; tick < 10; tick += 1) await settle()
    expect(failingSaves.get(yesterday)).toBe(0)
    const expected = () => toScoreSnapshotInput(scoreForDay(yesterday, sourcesWith(store.records)))
    expect(stored((await repository.listScoreSnapshots(yesterday, yesterday))[0]!)).not.toEqual(expected())

    await act(async () => latest!.answer(today, { mood: 4 }))
    await until(async () => isDeepStrictEqual(stored((await repository.listScoreSnapshots(yesterday, yesterday))[0]!), expected()))
  })

  it("scores yesterday again on each load, so Health that arrived late for it reaches its row", async () => {
    await repository.saveScoreSnapshot(
      yesterday,
      { score: 41, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { mood: 0.1 } },
      { updatedAt: 't', newId: () => 'mine' },
    )
    await mount()
    await until(async () => (await repository.listScoreSnapshots(yesterday, yesterday))[0]!.score !== 41)
    expect((await repository.listScoreSnapshots(yesterday, yesterday))[0]).toMatchObject({
      id: 'mine',
      ...toScoreSnapshotInput(scoreForDay(yesterday, sourcesWith(seeded))),
    })
  })

  it('RF-113 1: a weekly review filed late for a finished week rescores the days that count it, and no earlier day', async () => {
    await seedPastDays()
    // The review day was 3 days ago; the week before it is answered. Family and friends needs 2 answered weeks.
    const reviewDay = addDays(today, -3)
    const week = (weekStart: string, updatedAt: string) => ({
      id: weekStart, weekStart, socialDays: 0, callShare: null, strengthDays: null, sittingHours: null, tvHours: null, cigarettes: null, completedAt: 't', updatedAt,
    })
    const earlier = week(addDays(reviewDay, -13), 't1')
    const { store } = await mount({}, { weekly: weeklyValue('ready', { weeks: [earlier], periodic: [] }) })
    await until(async () => (await rowsFrom(pastDays[0]!)).length === 8)
    for (let tick = 0; tick < 5; tick += 1) await settle()
    const before = new Map((await rowsFrom(pastDays[0]!)).map((row) => [row.day, stored(row)]))

    // The late review is filed today.
    const filed: WeeklyScoringData = { weeks: [earlier, week(addDays(reviewDay, -6), 't2')], periodic: [] }
    await act(async () => setWeekly!(weeklyValue('ready', filed)))
    const withWeek = { ...sourcesWith(store.records), weekly: filed }
    const counted = [reviewDay, addDays(today, -2), yesterday]
    await until(async () => {
      const rows = await rowsFrom(reviewDay)
      return counted.every((day) => isDeepStrictEqual(stored(rows.find((row) => row.day === day)!), toScoreSnapshotInput(scoreForDay(day, withWeek))))
    })
    // The answers changed those rows (social days now count), and the days before the review day keep theirs.
    for (const day of counted) expect(stored((await repository.listScoreSnapshots(day, day))[0]!)).not.toEqual(before.get(day))
    for (const day of pastDays.filter((day) => day < reviewDay)) {
      expect(stored((await repository.listScoreSnapshots(day, day))[0]!)).toEqual(before.get(day))
    }
  })

  it('RF-113 2: writes only today until the first full pull has finished, then yesterday', async () => {
    await seedStaleDays()
    pulled = false
    await mount()
    await until(async () => (await rowsFrom(today)).length === 1)
    for (let tick = 0; tick < 10; tick += 1) await settle()
    expect(await daysScoredAgain()).toEqual([])

    pulled = true
    // The pull's check-ins reload the screen; any recalculation after it writes the past days.
    await act(async () => latest!.answer(today, { mood: 4 }))
    await until(async () => (await daysScoredAgain()).length === 1)
    expect(await daysScoredAgain()).toEqual([yesterday])
  })

  it.each([
    ['returning nothing', { readDailySteps: async (range: { dateKeys: readonly string[] }) => range.dateKeys.map((date) => ({ date, steps: null })) }],
    ['a read that fails', { getPermissionStatus: async () => Promise.reject(new Error('read failed')) }],
  ])('RF-223: Health connected but %s: a past day is written at once and keeps its Activity; a load with Health works it out', async (_name, broken) => {
    const connected: CheckInSetup = { onboarding: { ...onboarding, healthConnection: 'connected' } }
    // No steps the health app gives lead to this value.
    const activity = 0.123
    await seedStaleDays([yesterday], { activity })
    const activityYesterday = async () => (await repository.listScoreSnapshots(yesterday, yesterday))[0]!.pillarFractions.activity
    const first = await mount({ ...connected, services: { healthAdapter: { ...createFakeHealthAdapter('android'), ...broken } } })
    await until(async () => (await daysScoredAgain()).length === 1)
    expect(await activityYesterday()).toBe(activity)
    await first.view.unmount()

    const granted = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] } as const
    await mount({ ...connected, services: { healthAdapter: createFakeHealthAdapter('android', granted) } })
    await until(async () => (await activityYesterday()) !== activity)
    expect(await activityYesterday()).toEqual(expect.any(Number))
    expect(latest!.health?.days.some((entry) => entry.steps !== null)).toBe(true)
  })
})
