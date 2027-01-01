import type { PillarId } from '@tothe100/core-scoring'
import type { Workout } from '@tothe100/platform-health'
import { createScoreSnapshotRepository, createWeeklyAnswersRepository, readHealthDecisions } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { createWorkoutsReader } from './healthWorkouts'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { at, db, latest, list, options, phone, reviewDay, rowOf, settle, setUp, setUpScoreHistoryTests, start, today, withHealth, yesterday } from './scoreHistoryOnePhoneTestHarness'
import { recordedWorkout } from './workoutsTestHarness'

// Recorded workouts in the score, with the app's own provider, writer and database (scoring spec 6.1, 6.4 and 8.1;
// Dr. Fatima's ruling of 2 January 2027). 6,000 steps a day are half of the points for steps.

setUpScoreHistoryTests()

type HealthApp = { platform?: 'ios' | 'android'; isAllowed?: boolean; workouts?: readonly Workout[]; fails?: boolean }

const readerOf = ({ platform = 'android', isAllowed = true, workouts = [], fails = false }: HealthApp) =>
  createWorkoutsReader({
    adapter: {
      ...createFakeHealthAdapter(platform),
      canReadWorkouts: async () => (platform === 'ios' ? null : isAllowed),
      readWorkouts: async () => {
        if (fails) throw new Error('read failed')
        return [...workouts]
      },
    },
    gate: (adapter) => adapter,
    readFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
    hasHealthConsent: async () => true,
    readHealthDecisions: () => readHealthDecisions(db),
  })

const startWith = (healthApp: HealthApp, day = today) => start({ day, services: { readWorkouts: readerOf(healthApp) } })
const areaNow = (area: PillarId) => (latest!.score.status === 'ready' ? latest!.score.result.pillars.find(({ id }) => id === area) : undefined)?.fraction ?? null
const areaOf = async (area: PillarId, day: string) => (await rowOf(day)).pillarFractions[area]
const answerWeek = (weekStart: string, answers: { strengthDays?: number; sittingHours?: number }) =>
  createWeeklyAnswersRepository(db).saveAnswers(weekStart, answers, options)

// This phone scored the day, then another phone did, an hour later: its row has other results for some areas.
const scoredByPhoneB = async (day: string, areas: Partial<Record<PillarId, number>>) => {
  await start({ day })
  const row = await rowOf(day)
  await createScoreSnapshotRepository(db).putSyncRecords([
    { ...row, deleted: false, deviceId: 'phone-b', updatedAt: new Date(at(day).getTime() + 3_600_000).toISOString(), pillarFractions: { ...row.pillarFractions, ...areas } },
  ])
}

const stepsOnly = 0.5
// 150 minutes: all 5 points, with 4 of 8 for the steps.
const withMinutes = 0.69
const runs = [1, 3, 5].map((back) => recordedWorkout(addDays(yesterday, -back), 'running', 25))

describe('switched off', () => {
  it('reads no workouts, asks for no permission, and every score is as without them', async () => {
    await setUp({ answers: withHealth })
    const healthAdapter = { ...createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }), readDailySteps: async (range: { dateKeys: readonly string[] }) => range.dateKeys.map((date) => ({ date, steps: 6000 })) }
    healthAdapter.readWorkouts = jest.fn(async () => runs)
    await scoredByPhoneB(yesterday, { activity: 1, fitness: 1 })
    await start({ services: { healthAdapter } })
    expect(healthAdapter.readWorkouts).not.toHaveBeenCalled()
    expect(healthAdapter.canReadWorkouts).not.toHaveBeenCalled()
    expect(healthAdapter.requestPermissions).not.toHaveBeenCalled()
    expect(areaNow('activity')).toBe(stepsOnly)
    // The rules for past days wait for the switch too.
    expect(await areaOf('activity', yesterday)).toBe(stepsOnly)
    expect(await areaOf('fitness', yesterday)).toBeUndefined()
  })
})

describe('today', () => {
  it('counts the active minutes of the last 7 full days', async () => {
    await setUp({ answers: withHealth })
    await startWith({ workouts: runs })
    expect(areaNow('activity')).toBe(withMinutes)
    expect(await areaOf('activity', today)).toBe(withMinutes)
  })

  it('a failed reading costs neither steps nor sleep', async () => {
    await setUp({ answers: withHealth })
    await startWith({ fails: true })
    expect(latest!.status).toBe('ready')
    expect(areaNow('activity')).toBe(stepsOnly)
    expect(areaNow('sleep')).not.toBeNull()
  })

  it('a slow reading holds neither back; when it comes, today and yesterday get it', async () => {
    await setUp({ answers: withHealth })
    await start({ day: yesterday })
    let finish = () => undefined as void
    const slow = new Promise<void>((resolve) => void (finish = resolve))
    await start({ services: { readWorkouts: async (now) => slow.then(() => readerOf({ workouts: runs })(now)) } })
    await settle(60)
    expect(latest!.status).toBe('ready')
    expect(areaNow('activity')).toBe(stepsOnly)
    expect(areaNow('sleep')).not.toBeNull()
    finish()
    await settle()
    expect(areaNow('activity')).toBe(withMinutes)
    expect(await areaOf('activity', yesterday)).toBe(withMinutes)
  })

  it('recorded strength counts for review weeks with and without answers, and the own answer wins', async () => {
    await setUp({ answers: withHealth })
    // Two review weeks nobody answered: 2 days in one, 1 in the other.
    const workouts = [reviewDay, addDays(reviewDay, -2), addDays(reviewDay, -8)].map((day) => recordedWorkout(day, 'strength', 30))
    await startWith({ workouts })
    expect(areaNow('fitness')).toBe(0.75)
    await answerWeek(addDays(reviewDay, -6), { sittingHours: 9 })
    await startWith({ workouts })
    expect(areaNow('fitness')).toBe(0.75)
    await answerWeek(addDays(reviewDay, -6), { strengthDays: 0 })
    await startWith({ workouts })
    expect(areaNow('fitness')).toBe(0.25)
  })
})

describe('a past day (8.1)', () => {
  const savedWithMinutes = async () => {
    await setUp({ answers: withHealth })
    await startWith({ workouts: runs }, yesterday)
    expect(await areaOf('activity', yesterday)).toBe(withMinutes)
  }
  const anotherWorkout = [recordedWorkout(addDays(today, -20), 'gentle', 30)]

  it.each<[string, HealthApp, number]>([
    ['at least one workout: a deleted one loses its points', { workouts: anotherWorkout }, stepsOnly],
    ['at least one workout on an iPhone: the same', { platform: 'ios', workouts: anotherWorkout }, stepsOnly],
    ['no workout at all on an iPhone: the result stays', { platform: 'ios' }, withMinutes],
    ['no workout at all on Android, with the permission: "none" is a fact', {}, stepsOnly],
    ['Android without the permission: the result stays', { isAllowed: false }, withMinutes],
    ['a failed reading on Android: the result stays', { fails: true }, withMinutes],
    ['a failed reading on an iPhone: the result stays', { platform: 'ios', fails: true }, withMinutes],
  ])('%s', async (_, healthApp, expected) => {
    await savedWithMinutes()
    await startWith(healthApp)
    expect(await areaOf('activity', yesterday)).toBe(expected)
    // Today never uses a workout that no longer comes back.
    expect(areaNow('activity')).toBe(stepsOnly)
  })

  it('late steps still raise it while the workouts are not known', async () => {
    await savedWithMinutes()
    phone.steps = 9000
    await startWith({ platform: 'ios' })
    expect(await areaOf('activity', yesterday)).toBeGreaterThan(withMinutes)
  })

  it('accepted: a late sitting answer can not lower it while the workouts are not known', async () => {
    await setUp({ answers: withHealth })
    await startWith({ workouts: [1, 3, 5].map((back) => recordedWorkout(addDays(reviewDay, -back), 'running', 25)) }, reviewDay)
    await answerWeek(addDays(reviewDay, -6), { sittingHours: 12 })
    await startWith({ platform: 'ios' })
    expect(await areaOf('activity', reviewDay)).toBe(withMinutes)
  })
})

describe('Fitness and strength of a finished day', () => {
  const strength = [reviewDay, addDays(reviewDay, -2), addDays(reviewDay, -8), addDays(reviewDay, -9)].map((day) => recordedWorkout(day, 'strength', 30))

  it('stays as saved, whatever this phone recorded: another phone may know other days', async () => {
    await setUp({ answers: withHealth })
    await scoredByPhoneB(yesterday, { activity: 0.2, fitness: 0.25 })
    for (const healthApp of [{ workouts: strength }, {}, { platform: 'ios' as const }]) {
      await startWith(healthApp)
      expect(await areaOf('fitness', yesterday)).toBe(0.25)
      // The day itself was scored again.
      expect(await areaOf('activity', yesterday)).toBe(stepsOnly)
    }
    await startWith({ workouts: strength })
    expect(areaNow('fitness')).toBe(1)
  })

  it('a day saved without it stays without it', async () => {
    await setUp({ answers: withHealth })
    await scoredByPhoneB(yesterday, { activity: 0.2 })
    await startWith({ workouts: strength })
    expect(await areaOf('activity', yesterday)).toBe(stepsOnly)
    expect(await areaOf('fitness', yesterday)).toBeUndefined()
  })

  it('is worked out again when a weekly answer changes, once', async () => {
    await setUp({ answers: withHealth })
    const days = [reviewDay, addDays(reviewDay, 1), yesterday]
    for (const day of days) await scoredByPhoneB(day, { fitness: 0.1 })
    await answerWeek(addDays(reviewDay, -6), { strengthDays: 0 })
    expect(await list()).toEqual([`weeklyAnswered ${reviewDay}`])
    await startWith({ workouts: strength })
    // 0 by the own answer, and 2 recorded days in the week before.
    for (const day of days) expect(await areaOf('fitness', day)).toBe(0.5)
    expect(await list()).toEqual([])
    // The other phone's result arrives: opening the app again doesn't replace it.
    const row = await rowOf(yesterday)
    await createScoreSnapshotRepository(db).putSyncRecords([
      { ...row, deleted: false, deviceId: 'phone-b', updatedAt: new Date(at(today).getTime() + 3_600_000).toISOString(), pillarFractions: { ...row.pillarFractions, activity: 0.2, fitness: 0.9 } },
    ])
    await startWith({ workouts: strength })
    expect(await areaOf('fitness', yesterday)).toBe(0.9)
    expect(await areaOf('activity', yesterday)).toBe(stepsOnly)
  })
})

it('stores nothing of a workout itself', async () => {
  await setUp({ answers: withHealth })
  await startWith({ workouts: runs })
  const tables = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
  for (const { name } of tables) expect(JSON.stringify(await db.getAll(`SELECT * FROM "${name}"`))).not.toMatch(/"running"|strengthBounds|firstFullDay/)
})
