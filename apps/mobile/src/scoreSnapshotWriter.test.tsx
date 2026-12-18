import { act, render, screen } from '@testing-library/react-native'
import { createScoreSnapshotRepository, createSyncOutboxRepository, type CheckInRecord, type ScoreSnapshotRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { Text } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { useCheckIn, type CheckInContextValue } from './hooks'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { openTestDatabase } from './sync/testDatabase'

// RF-23 PR C: the check-in saves the daily score after each recalculation and backfills missed days (plan section 3).
// The rows are data only; nothing on screen reads them yet.

const today = '2026-11-30'
const yesterday = addDays(today, -1)
// setUpCheckIn's onboarding finished on 20 Nov, so the whole 7-day window (23-29 Nov) is after onboarding.
const backfillDays = [-7, -6, -5, -4, -3, -2, -1].map((back) => addDays(today, back))

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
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

const mount = async (setup: CheckInSetup = {}) => {
  const harness = setUpCheckIn({ onboarding, records: [...seeded], ...setup })
  harness.store.scoreSnapshots = createScoreSnapshotStore(repository, { now: () => new Date(2026, 10, 30, 15, 0), newId: () => `s-${(ids += 1)}`, deviceId: 'phone-a' })
  const view = await render(
    <harness.Providers>
      <Probe />
    </harness.Providers>,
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
})

beforeEach(async () => {
  ids = 0
  latest = null
  db = await openTestDatabase()
  repository = createScoreSnapshotRepository(db)
})

describe('the score writer in the check-in', () => {
  it("saves today's row from the score Home shows, and backfills the 7 missed days from each day's own data", async () => {
    await mount()
    await until(async () => (await rowsFrom(backfillDays[0]!)).length === 8)
    const rows = await rowsFrom(backfillDays[0]!)
    const score = latest!.score
    if (score.status !== 'ready') throw new Error('score not ready')
    expect(score.result.score).not.toBeNull()

    expect(stored(rows.find((row) => row.day === today)!)).toEqual(toScoreSnapshotInput(score.result))
    for (const day of backfillDays) {
      expect(stored(rows.find((row) => row.day === day)!)).toEqual(toScoreSnapshotInput(scoreForDay(day, sourcesWith(seeded))))
    }
    // Nothing older than 7 days.
    expect(await repository.listScoreSnapshots('2026-01-01', addDays(today, -8))).toEqual([])
  })

  it('queues nothing more when the app opens again with nothing changed, and backfills nothing before the latest row', async () => {
    const first = await mount()
    await until(async () => (await rowsFrom(backfillDays[0]!)).length === 8)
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

  it("rewrites yesterday's row when an answer is saved for yesterday", async () => {
    const { store } = await mount()
    await until(async () => (await rowsFrom(backfillDays[0]!)).length === 8)
    const before = (await rowsFrom(yesterday)).find((row) => row.day === yesterday)!

    await act(async () => latest!.answer(yesterday, { mood: 1, drinks: 9 }))
    const rowYesterday = async () => (await repository.listScoreSnapshots(yesterday, yesterday))[0]!
    await until(async () => (await rowYesterday()).updatedAt !== before.updatedAt || JSON.stringify(stored(await rowYesterday())) !== JSON.stringify(stored(before)))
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
    // The latest row was yesterday's, so nothing before it was backfilled.
    expect(await repository.listScoreSnapshots('2026-01-01', addDays(today, -2))).toEqual([])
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
})
