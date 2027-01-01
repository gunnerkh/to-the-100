import { act, render } from '@testing-library/react-native'
import { checkInDayFor, currentScoringConfig, type PillarId } from '@tothe100/core-scoring'
import {
  createScoreSnapshotRepository,
  noteScoringAnswers,
  scoringAnswersKey,
  type CheckInRecord,
  type ScoreSnapshotRecord,
  type ScoreSnapshotRepository,
  type SqlDatabase,
  type TobaccoInput,
} from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type MemoryQuitPlanStore } from './checkInTestHarness'
import { useCheckIn, type CheckInContextValue } from './hooks'
import { emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// RF-219 (Dr. Fatima): a changed answer counts from the check-in day it is given. Yesterday keeps the areas it decides,
// and is still updated with late steps, sleep and check-in answers in the others.

const today = '2026-11-30'
const yesterday = addDays(today, -1)
const afternoon = new Date(2026, 10, 30, 15, 0)

const smoking: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const usedTo: TobaccoInput = { ...smoking, status: 'former', products: [], stoppedAgo: 'over15' }
const quitting: TobaccoInput = { ...smoking, status: 'quitting', quitDate: '2026-11-22' }

const profile = { ...emptyProfile, birthYear: 1950, sex: 'male' as const, heightCm: 175, weightKg: 74, wheelchair: false }
const onboarding: Partial<OnboardingAnswers> = {
  profile,
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'] },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
  healthConnection: 'connected',
  alcohol: 'yes',
}

// 2 drinks a day: under the weekly limit for a man in Japan, over it for a woman.
const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) =>
  checkInRecord(addDays(today, index - 39), { mood: 3, drinks: 2, goodGroups: ['vegetables', 'fruit'], limitAnswer: false, smokeFree: true }),
)

let latest: CheckInContextValue | null = null
const Probe = () => {
  latest = useCheckIn()
  return null
}

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let ids = 0

type Start = {
  change?: Partial<OnboardingAnswers>
  tobacco?: TobaccoInput
  steps?: number
  now?: Date
  records?: CheckInRecord[]
}

const settle = async (ticks = 12) => {
  for (let tick = 0; tick < ticks; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

// One start of the app on the same phone database.
const start = async ({ change = {}, tobacco = smoking, steps = 5000, now = afternoon, records = [...seeded] }: Start = {}) => {
  const health = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  const harness = setUpCheckIn({
    onboarding: { ...onboarding, ...change },
    tobacco,
    records,
    now,
    services: { region: 'JP', healthAdapter: { ...health, readDailySteps: async (range) => range.dateKeys.map((date) => ({ date, steps })) } },
  })
  harness.store.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => now,
    newId: () => `s-${(ids += 1)}`,
    noteScoringAnswers: (values, options) => noteScoringAnswers(db, values, options),
  })
  const view = await render(
    <harness.Providers>
      <Probe />
    </harness.Providers>,
  )
  await settle()
  return { ...harness, view }
}

// The app opened on the days before, so they have a row (one without stays empty, RF-223), and then now.
const startWithPast = async (setup: Start = {}, days: string[] = [yesterday]) => {
  for (const day of days) await (await start({ ...setup, now: new Date(`${day}T15:00:00`) })).view.unmount()
  return start(setup)
}

const rowOf = async (day: string): Promise<ScoreSnapshotRecord> => {
  const row = (await repository.listScoreSnapshots(day, day))[0]
  if (!row) throw new Error(`no row for ${day}`)
  return row
}

beforeEach(async () => {
  latest = null
  ids = 0
  db = await openAgreedDatabase()
  repository = createScoreSnapshotRepository(db)
})

type Case = [name: string, before: Start, after: Start, kept: PillarId[]]

const cases: Case[] = [
  ['the tobacco answer', {}, { tobacco: usedTo }, ['smokeFree']],
  ['a stopped quit plan', { tobacco: quitting }, { tobacco: smoking }, ['smokeFree']],
  ['a quit plan with a new date', { tobacco: quitting }, { tobacco: { ...quitting, quitDate: today } }, ['smokeFree']],
  ['the birth year', {}, { change: { profile: { ...profile, birthYear: 1990 } } }, ['activity']],
  ['wheelchair use', {}, { change: { profile: { ...profile, wheelchair: true } } }, ['activity']],
  ['a wheelchair answer that is gone', {}, { change: { profile: { ...profile, wheelchair: null } } }, ['activity']],
  ['the height', {}, { change: { profile: { ...profile, heightCm: 150 } } }, ['body']],
  ['the sex', {}, { change: { profile: { ...profile, sex: 'female' } } }, ['alcohol']],
  ['the alcohol answer', {}, { change: { alcohol: null } }, ['alcohol']],
  ['a deleted setup weight', {}, { change: { profile: { ...profile, weightKg: null } } }, ['body']],
]

describe('an answer changed today', () => {
  it.each(cases)('%s: yesterday stays after a restart, today changes', async (_name, before, after, kept) => {
    const first = await startWithPast(before)
    const yesterdayBefore = await rowOf(yesterday)
    const todayBefore = await rowOf(today)
    await first.view.unmount()

    await (await start(after)).view.unmount()
    // And on every later start that day.
    await start(after)
    expect((await rowOf(yesterday)).pillarFractions).toEqual(yesterdayBefore.pillarFractions)
    expect((await rowOf(yesterday)).score).toBe(yesterdayBefore.score)
    const todayAfter = await rowOf(today)
    for (const area of kept) expect(todayAfter.pillarFractions[area]).not.toBe(todayBefore.pillarFractions[area])
  })

  it('a quit plan started today changes nothing yesterday', async () => {
    const { view } = await startWithPast()
    const before = await rowOf(yesterday)
    await view.unmount()
    await start({ tobacco: { ...quitting, quitDate: today } })
    expect((await rowOf(yesterday)).pillarFractions).toEqual(before.pillarFractions)
  })

  it('late steps still reach yesterday, beside the kept tobacco part', async () => {
    const { view } = await startWithPast()
    const before = await rowOf(yesterday)
    await view.unmount()
    await start({ tobacco: usedTo, steps: 6000 })
    const after = await rowOf(yesterday)
    expect(after.pillarFractions.activity).toBeGreaterThan(before.pillarFractions.activity!)
    expect(after.pillarFractions).toEqual({ ...before.pillarFractions, activity: after.pillarFractions.activity })
    expect(after.score).toBeGreaterThan(before.score)
  })

  it('a late check-in for yesterday counts, beside the kept tobacco part', async () => {
    const { view } = await startWithPast({ tobacco: quitting })
    const before = await rowOf(yesterday)
    await view.unmount()
    await start({ tobacco: smoking })
    await act(async () => latest!.answer(yesterday, { mood: 5, drinks: 9 }))
    await settle()
    const after = await rowOf(yesterday)
    expect(after.pillarFractions.smokeFree).toBe(before.pillarFractions.smokeFree)
    expect(after.pillarFractions.mood).toBeGreaterThan(before.pillarFractions.mood!)
    expect(after.pillarFractions.alcohol).toBeLessThan(before.pillarFractions.alcohol!)
  })

  it('an area first answered today was not measured yesterday, and stays so', async () => {
    const { view } = await startWithPast({ change: { alcohol: null } })
    await view.unmount()
    await start()
    expect((await rowOf(yesterday)).pillarFractions).not.toHaveProperty('alcohol')
    expect((await rowOf(today)).pillarFractions).toHaveProperty('alcohol')
  })

  it('a day with no row stays empty', async () => {
    const { view } = await startWithPast()
    await view.unmount()
    await db.run('DELETE FROM score_snapshots WHERE day = ?', [yesterday])
    await start({ tobacco: usedTo })
    expect(await repository.listScoreSnapshots(yesterday, yesterday)).toEqual([])
  })
})

it('no change: late steps update yesterday', async () => {
  const { view } = await startWithPast()
  const before = await rowOf(yesterday)
  await view.unmount()
  await start({ steps: 6000 })
  expect((await rowOf(yesterday)).pillarFractions.activity).toBeGreaterThan(before.pillarFractions.activity!)
})

it('no change: a late "I smoked" for yesterday counts with a quit plan', async () => {
  const slips = seeded.map((record) => ([addDays(today, -2), addDays(today, -3)].includes(record.day) ? { ...record, smokeFree: false } : record))
  await startWithPast({ tobacco: quitting, records: slips })
  const before = await rowOf(yesterday)
  await act(async () => latest!.answer(yesterday, { smokeFree: false }))
  await settle()
  expect((await rowOf(yesterday)).pillarFractions.smokeFree).toBeLessThan(before.pillarFractions.smokeFree!)
})

describe('from another phone', () => {
  // The pulled row, and the app reading again.
  const pull = async ({ quitPlanStore }: { quitPlanStore: MemoryQuitPlanStore | null }, row: TobaccoInput, updatedAt: string) => {
    await db.run('INSERT INTO tobacco (id, status, products, stopped_ago, updated_at) VALUES (?, ?, ?, ?, ?)', ['t-1', row.status, '[]', row.stoppedAgo, updatedAt])
    quitPlanStore!.row = { ...row, id: 't-1', updatedAt }
  }

  it('changed there today: yesterday stays, also for an answer given to yesterday after the pull', async () => {
    const first = await startWithPast()
    const before = await rowOf(yesterday)
    await pull(first, usedTo, new Date(2026, 10, 30, 9, 0).toISOString())
    await first.view.unmount()
    await start({ tobacco: usedTo })
    await act(async () => latest!.answer(yesterday, { mood: 5 }))
    await settle()
    const after = await rowOf(yesterday)
    expect(after.pillarFractions).toEqual({ ...before.pillarFractions, mood: after.pillarFractions.mood })
    expect(after.pillarFractions.mood).toBeGreaterThan(before.pillarFractions.mood!)
  })

  it('sleep times pulled for past days (RF-210 part S): a saved score stays, except yesterday, which still takes late answers', async () => {
    const first = await startWithPast({}, [-3, -2, -1].map((offset) => addDays(today, offset)))
    const days = [-3, -2].map((offset) => addDays(today, offset))
    const before = await Promise.all(days.map(rowOf))
    const yesterdayBefore = await rowOf(yesterday)
    await first.view.unmount()
    const withTimes = seeded.map((record) => ({
      ...record,
      sleepStart: new Date(`${addDays(record.day, -1)}T23:00:00`).toISOString(),
      sleepEnd: new Date(`${record.day}T07:00:00`).toISOString(),
    }))
    await start({ records: withTimes })
    expect(await Promise.all(days.map(rowOf))).toEqual(before)
    expect((await rowOf(yesterday)).pillarFractions.sleep).not.toBe(yesterdayBefore.pillarFractions.sleep)
  })

  it('changed there yesterday and pulled today: yesterday has the new answer, the day before the old one', async () => {
    const first = await startWithPast({}, [addDays(today, -2), yesterday])
    const before = await rowOf(addDays(today, -2))
    await pull(first, usedTo, new Date(2026, 10, 29, 12, 0).toISOString())
    await first.view.unmount()
    await start({ tobacco: usedTo })
    await act(async () => latest!.answer(addDays(today, -2), { rested: 3 }))
    await settle()
    expect((await rowOf(yesterday)).pillarFractions.smokeFree).toBe((await rowOf(today)).pillarFractions.smokeFree)
    expect((await rowOf(addDays(today, -2))).pillarFractions.smokeFree).toBe(before.pillarFractions.smokeFree)
  })
})

describe("this phone's first note of the answers", () => {
  const storeTobacco = (row: TobaccoInput, updatedAt: Date) =>
    db.run(
      `INSERT INTO tobacco (id, status, products, stopped_ago, updated_at) VALUES ('t-1', ?, '[]', ?, ?)
       ON CONFLICT (id) DO UPDATE SET status = excluded.status, stopped_ago = excluded.stopped_ago, updated_at = excluded.updated_at`,
      [row.status, row.stoppedAgo, updatedAt.toISOString()],
    )
  const forgetNotes = () => db.run('DELETE FROM sync_state WHERE key = ?', [scoringAnswersKey])

  it('a new phone, with the answer changed today on the other one: yesterday stays', async () => {
    const other = await startWithPast()
    const { score, measuredCount, configVersion, pillarFractions } = await rowOf(yesterday)
    await other.view.unmount()

    // Another database: only what sync brought.
    db = await openAgreedDatabase()
    repository = createScoreSnapshotRepository(db)
    await repository.saveScoreSnapshot(yesterday, { score, measuredCount, configVersion, pillarFractions }, { updatedAt: 't', newId: () => 'pulled' })
    await storeTobacco(usedTo, new Date(2026, 10, 30, 9, 0))
    await start({ tobacco: usedTo })
    expect(await rowOf(yesterday)).toMatchObject({ id: 'pulled', score, pillarFractions })
    expect((await rowOf(today)).pillarFractions.smokeFree).not.toBe(pillarFractions.smokeFree)
  })

  it('the first start after the update, with the answer changed earlier that day: yesterday stays', async () => {
    const { view } = await startWithPast()
    const before = await rowOf(yesterday)
    await view.unmount()
    await forgetNotes()
    await storeTobacco(usedTo, new Date(2026, 10, 30, 9, 0))
    await start({ tobacco: usedTo })
    expect((await rowOf(yesterday)).pillarFractions).toEqual(before.pillarFractions)
  })

  it('rows last written days ago: late steps still reach yesterday', async () => {
    const { view } = await startWithPast()
    const before = await rowOf(yesterday)
    await view.unmount()
    await forgetNotes()
    await db.run("INSERT INTO profile (id, birth_year, updated_at) VALUES ('p-1', 1950, ?)", [new Date(2026, 10, 25, 12, 0).toISOString()])
    await start({ steps: 6000 })
    expect((await rowOf(yesterday)).pillarFractions.activity).toBeGreaterThan(before.pillarFractions.activity!)
  })
})

describe('around 04:00', () => {
  const at = (hour: number, minute: number) => new Date(2026, 10, 30, hour, minute)

  it('changed at 03:59: it is still the day before, which has the new answer after 04:00', async () => {
    expect(checkInDayFor(at(3, 59))).toBe(yesterday)
    await (await startWithPast({ now: at(3, 58) }, [addDays(today, -2)])).view.unmount()
    await (await start({ now: at(3, 59), tobacco: usedTo })).view.unmount()
    const changed = await rowOf(yesterday)
    await start({ now: at(4, 1), tobacco: usedTo, steps: 6000 })
    const after = await rowOf(yesterday)
    expect(after.pillarFractions.smokeFree).toBe(changed.pillarFractions.smokeFree)
    expect(after.pillarFractions.smokeFree).toBe((await rowOf(today)).pillarFractions.smokeFree)
    expect((await rowOf(addDays(today, -2))).pillarFractions.smokeFree).not.toBe(after.pillarFractions.smokeFree)
  })

  it('changed at 04:01: the day that just ended keeps the old answer', async () => {
    await (await start({ now: at(3, 59) })).view.unmount()
    const before = await rowOf(yesterday)
    await (await start({ now: at(4, 0) })).view.unmount()
    await start({ now: at(4, 1), tobacco: usedTo })
    expect((await rowOf(yesterday)).pillarFractions.smokeFree).toBe(before.pillarFractions.smokeFree)
    expect((await rowOf(today)).pillarFractions.smokeFree).not.toBe(before.pillarFractions.smokeFree)
  })
})

describe('the review day', () => {
  // setUpCheckIn's review day is Sunday 29 November.
  it('a row from an older scoring config is worked out again with the tobacco part it was stored with', async () => {
    const { view } = await startWithPast()
    const row = await rowOf(yesterday)
    await view.unmount()
    await db.run("UPDATE score_snapshots SET config_version = 'v0' WHERE day = ?", [yesterday])
    await start({ tobacco: usedTo, steps: 6000 })
    const state = latest!.lastWeeklyScore
    if (state.status !== 'ready' || !state.weekly) throw new Error('no weekly score')
    expect(state.weekly.day).toBe(yesterday)
    expect(state.weekly.fractions.smokeFree).toBe(row.pillarFractions.smokeFree)
    expect(state.weekly.fractions.activity).toBeGreaterThan(row.pillarFractions.activity!)
    // The row itself is never rewritten.
    expect(await rowOf(yesterday)).toMatchObject({ configVersion: 'v0', score: row.score })
    expect(currentScoringConfig.version).not.toBe('v0')
  })

  it("its own row keeps the old answer, so the change shows as this week's", async () => {
    const { view } = await startWithPast()
    const row = await rowOf(yesterday)
    await view.unmount()
    await start({ tobacco: usedTo })
    const state = latest!.lastWeeklyScore
    expect(state.status === 'ready' && state.weekly?.score).toBe(row.score)
  })
})
