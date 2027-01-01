import { act, render } from '@testing-library/react-native'
import type { DailyWeight, HealthAdapter } from '@tothe100/platform-health'
import {
  clearScoreChanges,
  createHealthWeightRepository,
  createScoreSnapshotRepository,
  keepStoredScoreChanges,
  readHealthEraseCount,
  readScoreChanges,
  type HealthWeightRepository,
  type ScoreSnapshotRepository,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, type AppStateStatus } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { createHealthWeightService } from './healthWeight'
import { emptySnapshot, WeeklyReviewContext } from './hooks'
import type { WeeklyReviewContextValue } from './hooks/useWeeklyReview'
import { emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// RF-234 and 2i: when the health app's weights are read, and what a saved past score keeps after it. On the phone's tables.

const today = '2026-11-30'
const yesterday = addDays(today, -1)
const dayBefore = addDays(today, -2)
const now = new Date(2026, 10, 30, 15, 0)

const weightOn = (date: string, kilograms: number): DailyWeight => ({ date, measuredAt: new Date(`${date}T08:00:00`), kilograms, sourceId: 'scale' })
// Two weeks with strength days: a seventh area, so there is a score without Body too.
const weeks = [-20, -13].map((back) => ({
  id: `week${back}`, weekStart: addDays(today, back), socialDays: null, callShare: null, strengthDays: 2, sittingHours: null, tvHours: null, cigarettes: null, completedAt: 't', updatedAt: 't',
}))

let db: SqlDatabase
let weights: HealthWeightRepository
let scores: ScoreSnapshotRepository
let phone: { weights: DailyWeight[] }
let floor: HealthImportFloor
// What happened, in order: each reading with its option, and each past day saved.
let events: string[]
let holdReading: Promise<void> | null
let holdWeekly: Promise<void> | null
let appStateListeners: ((state: AppStateStatus) => void)[]
let ids = 0

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

const nothingSaved = async () => false
const loadWeekly = async (): Promise<WeeklyReviewContextValue> => {
  const scoreChanges = await readScoreChanges(db)
  const saved = await weights.load()
  const data = { ...emptySnapshot, weeks, scoreChanges, healthWeights: saved.weights, replacedHealthWeightDays: saved.replacedDays, deletedHealthWeightDays: saved.deletedDays }
  return {
    status: 'ready',
    data,
    saveError: false,
    saveErrorNotice: null,
    answerWeek: nothingSaved,
    savePeriodic: nothingSaved,
    deletePeriodic: nothingSaved,
    reload: async () => true,
    answerItem: async () => undefined,
    saveFocus: async () => undefined,
    eraseCountNow: () => undefined,
    saveWeek: nothingSaved,
    updateState: () => undefined,
    setTypicalDay: () => undefined,
    retry: () => undefined,
  }
}

// The weekly review's data, read again after each change, as useWeeklyReviewState does.
const Weekly = ({ initial, children }: { initial: WeeklyReviewContextValue; children: ReactNode }) => {
  const [value, setValue] = useState(initial)
  const isActive = useRef(true)
  useEffect(() => {
    const reload = () => void Promise.resolve(holdWeekly).then(loadWeekly).then((next) => isActive.current && setValue(next))
    listeners.add(reload)
    return () => {
      isActive.current = false
      listeners.delete(reload)
    }
  }, [])
  return <WeeklyReviewContext.Provider value={value}>{children}</WeeklyReviewContext.Provider>
}

const settle = async (ticks = 15) => {
  for (let tick = 0; tick < ticks; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

// Each call of the health app that `healthWeight.ts` makes.
let healthAppCalls: string[]
const watched = (adapter: HealthAdapter): HealthAdapter => ({
  ...adapter,
  canReadWeights: async () => {
    healthAppCalls.push('canReadWeights')
    return adapter.canReadWeights()
  },
  readWeights: async (range) => {
    healthAppCalls.push('readWeights')
    return adapter.readWeights(range)
  },
})

const start = async ({ isConnected = true, day = today }: { isConnected?: boolean; day?: string } = {}) => {
  const at = new Date(`${day}T15:00:00`)
  const service = createHealthWeightService({
    gate: (inner) => inner,
    adapter: watched({ ...createFakeHealthAdapter('android'), canReadWeights: async () => true, readWeights: async () => phone.weights }),
    readFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
    hasHealthConsent: async () => true,
    readHealthEraseCount: () => readHealthEraseCount(db),
    repository: weights,
    now: () => at,
    newId: () => `w-${(ids += 1)}`,
    onChanged: notify,
  })
  const harness = setUpCheckIn({
    now: at,
    onboarding: {
      // No weight from setup: Body comes from the health app's weight alone.
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175 },
      tobacco: { ...emptyTobacco, status: 'never' },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
      healthConnection: isConnected ? 'connected' : null,
    },
    records: Array.from({ length: 40 }, (_, index) => checkInRecord(addDays(today, index - 39), { mood: 3, drinks: 1, goodGroups: ['vegetables', 'fruit'], limitAnswer: false })),
    services: {
      healthAdapter: createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
      readLatestWeight: async (options) => {
        events.push(`read ${options.arePastDaysSaved}`)
        await holdReading
        return service.readLatest(options)
      },
    },
  })
  const base = createScoreSnapshotStore(scores, { now: () => at, newId: () => `s-${(ids += 1)}`, readHealthImportFloor: async () => floor, scoreChanges: { read: () => readScoreChanges(db), keepStored: (seen) => keepStoredScoreChanges(db, seen), clear: (seen) => clearScoreChanges(db, seen) } })
  harness.store.scoreSnapshots = {
    ...base,
    save: async (day, result, guard) => {
      const outcome = await base.save(day, result, guard)
      if (day < today) events.push(`saved ${day}`)
      return outcome
    },
  }
  const view = await render(
    <Weekly initial={await loadWeekly()}>
      <harness.Providers>{null}</harness.Providers>
    </Weekly>,
  )
  await settle()
  return view
}

// The app opened on these days, so they have a row (one without stays empty, RF-223).
const openOn = async (...days: string[]) => {
  for (const day of days) await (await start({ day })).unmount()
  events = []
}

const rowOf = async (day: string) => (await scores.listScoreSnapshots(day, day))[0]
const bodyOn = async (day: string) => (await rowOf(day))?.pillarFractions.body
const reads = () => events.filter((event) => event.startsWith('read'))
const comeBack = async () => {
  for (const state of ['inactive', 'background', 'inactive', 'active'] as const) await act(async () => appStateListeners.forEach((listener) => listener(state)))
  await settle()
}

beforeEach(async () => {
  appStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const added = listener as (state: AppStateStatus) => void
    appStateListeners.push(added)
    return { remove: () => void (appStateListeners = appStateListeners.filter((other) => other !== added)) }
  })
  ids = 0
  events = []
  healthAppCalls = []
  holdReading = null
  holdWeekly = null
  phone = { weights: [] }
  floor = { canReadHealth: true, healthImportSince: null }
  db = await openAgreedDatabase()
  weights = createHealthWeightRepository(db)
  scores = createScoreSnapshotRepository(db)
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('when the weights are read', () => {
  it('twice per load: at once, and again after the past days are saved', async () => {
    phone.weights = [weightOn(addDays(today, -10), 71)]
    await openOn(yesterday)
    await start()
    expect(events).toContain(`saved ${yesterday}`)
    expect(reads()).toEqual(['read false', 'read true'])
    expect(events.indexOf('read true')).toBeGreaterThan(events.lastIndexOf(`saved ${yesterday}`))
  })

  it('only the first time while the past days can\'t be saved', async () => {
    floor = { canReadHealth: false, reason: 'offline' }
    await start()
    expect(reads()).toEqual(['read false'])
  })

  // RF-279: it can be the only phone. The health app is never asked, not even for permission.
  it('the health app was never connected: the older weight next to one with a wrong date still goes on day 91, not on day 90', async () => {
    const wrongDay = addDays(today, -90)
    const add = (day: string, kg: number, at: string) => db.run('INSERT INTO health_daily (id, day, weight_kg, updated_at, device_id) VALUES (?, ?, ?, ?, ?)', [day, day, kg, at, 'old-phone'])
    await add(wrongDay, 80, `${addDays(wrongDay, -10)}T09:00:00.000Z`)
    await add(addDays(wrongDay, -1), 48, `${addDays(wrongDay, -1)}T09:00:00.000Z`)
    const days = async () => (await weights.load()).weights.map(({ day }) => day)
    // So that yesterday has a row, and the past days can be saved.
    await openOn(yesterday)
    await (await start({ isConnected: false })).unmount()
    expect(reads()).toEqual(['read false', 'read true'])
    expect(await days()).toEqual([wrongDay, addDays(wrongDay, -1)])
    healthAppCalls = []
    await start({ isConnected: false, day: addDays(today, 1) })
    expect(await days()).toEqual([wrongDay])
    expect(healthAppCalls).toEqual([])
  })

  it('the second waits for the first', async () => {
    await openOn(yesterday)
    let release: () => void = () => undefined
    holdReading = new Promise((resolve) => (release = resolve))
    await start()
    expect(events).toContain(`saved ${yesterday}`)
    expect(reads()).toEqual(['read false'])
    release()
    await settle()
    expect(reads()).toEqual(['read false', 'read true'])
  })

  it('once on a return to the app, without clearing older weights', async () => {
    await start()
    events = []
    await comeBack()
    expect(reads()).toEqual(['read false'])
  })

  it('never from the health app without a connection to it, and not on a return', async () => {
    await start({ isConnected: false })
    events = []
    await comeBack()
    expect(reads()).toEqual([])
    expect(healthAppCalls).toEqual([])
  })
})

describe('what a saved past score keeps', () => {
  const startWith = async (...saved: DailyWeight[]) => {
    phone.weights = saved
    await openOn(yesterday, today)
  }

  it("a newer weight replaces yesterday's: yesterday keeps Body, on every later start", async () => {
    await startWith(weightOn(addDays(today, -10), 95))
    const before = await rowOf(yesterday)
    expect(before?.pillarFractions.body).toEqual(expect.any(Number))

    phone.weights = [weightOn(addDays(today, -10), 95), weightOn(today, 70)]
    await (await start()).unmount()
    expect(await weights.load()).toMatchObject({ weights: [{ day: today, kg: 70 }], replacedDays: [addDays(today, -10)] })
    await start()
    expect(await rowOf(yesterday)).toEqual(before)
    expect(await bodyOn(today)).not.toBe(before?.pillarFractions.body)
  })

  it('a day saved without Body stays without it when its weight is replaced', async () => {
    await openOn(yesterday, today)
    expect(await bodyOn(yesterday)).toBeUndefined()
    await weights.settleReading(
      { weights: [{ day: addDays(today, -10), kg: 95 }], fromDay: addDays(today, -29), toDay: today, isAllowed: true },
      { today, arePastDaysSaved: true, updatedAt: now.toISOString(), newId: () => 'w-old' },
    )
    phone.weights = [weightOn(today, 70)]
    await weights.settleReading(
      { weights: [{ day: addDays(today, -10), kg: 95 }, { day: today, kg: 70 }], fromDay: addDays(today, -29), toDay: today, isAllowed: true },
      { today, arePastDaysSaved: true, updatedAt: now.toISOString(), newId: () => 'w-new' },
    )
    await start()
    expect(await bodyOn(yesterday)).toBeUndefined()
  })

  it("yesterday's only weight deleted in the health app: Body goes at that reading, for each past day it counted on", async () => {
    phone.weights = [weightOn(dayBefore, 95)]
    await openOn(dayBefore, yesterday, today)
    expect(await bodyOn(dayBefore)).toEqual(expect.any(Number))
    expect(await bodyOn(yesterday)).toEqual(expect.any(Number))

    phone.weights = []
    await start()
    expect(await bodyOn(yesterday)).toBeUndefined()
    expect(await bodyOn(dayBefore)).toBeUndefined()
    expect(await bodyOn(today)).toBeUndefined()
  })

  it('deleted in the health app and a newer one added at the same reading: the deletion wins', async () => {
    await startWith(weightOn(yesterday, 95))
    expect(await bodyOn(yesterday)).toEqual(expect.any(Number))
    phone.weights = [weightOn(today, 70)]
    await start()
    // Gone, not replaced: its row is a tombstone (RF-236).
    expect((await weights.load()).replacedDays).toEqual([])
    expect(await bodyOn(yesterday)).toBeUndefined()
    expect(await bodyOn(today)).toEqual(expect.any(Number))
  })

  it('the same when the weekly data comes later: the day waits, and is not scored with the deleted weight', async () => {
    await startWith(weightOn(yesterday, 95))
    phone.weights = [weightOn(today, 70)]
    let release: () => void = () => undefined
    holdWeekly = new Promise((resolve) => (release = resolve))
    await start()
    expect(await bodyOn(yesterday)).toEqual(expect.any(Number))
    expect(reads().at(-1)).toBe('read false')
    release()
    await settle()
    expect(await bodyOn(yesterday)).toBeUndefined()
    expect(reads().at(-1)).toBe('read true')
  })

  it('deleted in the health app, an older one left: the past day is scored from the older one', async () => {
    await startWith(weightOn(yesterday, 95))
    const before = await bodyOn(yesterday)
    phone.weights = [weightOn(addDays(today, -10), 70)]
    await start()
    expect(await bodyOn(yesterday)).toEqual(expect.any(Number))
    expect(await bodyOn(yesterday)).not.toBe(before)
  })

  it('deleted on a return to the app: Body goes too', async () => {
    await startWith(weightOn(yesterday, 95))
    await start()
    expect(await bodyOn(yesterday)).toEqual(expect.any(Number))
    phone.weights = []
    await comeBack()
    expect(await bodyOn(yesterday)).toBeUndefined()
  })

  it('deleted in our app while it is open: Body goes at once, and stays away', async () => {
    await startWith(weightOn(yesterday, 95))
    const view = await start()
    await weights.deleteWeight(yesterday, { updatedAt: now.toISOString() })
    await act(async () => notify())
    await settle()
    expect(await bodyOn(yesterday)).toBeUndefined()
    await view.unmount()
    phone.weights = [weightOn(yesterday, 95), weightOn(today, 70)]
    await start()
    expect(await bodyOn(yesterday)).toBeUndefined()
  })

  it('a deletion found while the past days can\'t be saved waits for them, and still wins', async () => {
    await startWith(weightOn(yesterday, 95))
    floor = { canReadHealth: false, reason: 'offline' }
    phone.weights = [weightOn(today, 70)]
    await start()
    expect(await bodyOn(yesterday)).toEqual(expect.any(Number))
    floor = { canReadHealth: true, healthImportSince: null }
    await comeBack()
    expect(await bodyOn(yesterday)).toBeUndefined()
  })
})
