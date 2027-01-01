import { computeSleepCoverage, computeStepsCoverage, createLocalDayRange, type HealthCoverageReport } from '@tothe100/platform-health'
import { createProfileRepository, createScoreSnapshotRepository, noteScoringAnswers, scoringAnswersKey } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { calculateCheckInScore, checkInHistoryFor } from './checkInScore'
import { checkInRecord } from './checkInTestHarness'
import { canCalculateScore } from './onboardingFlow'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, writePastScoreSnapshots, type DayScoringSources } from './scoreSnapshots'
import { scoringAnswerValues } from './scoringAnswers'
import { openAgreedDatabase } from './healthConsentTestHarness'

// PRD-002 and RF-249: Activity is scored on steps only after "No" to "Do you use a wheelchair?" (scoring spec 6.1), and
// past days keep the Activity their row has.

const today = '2026-12-16'
const yesterday = '2026-12-15'
const older = '2026-12-12'
const now = new Date(2026, 11, 16, 15, 0)

const answersWith = (wheelchair: boolean | null, change: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({
  ...emptyAnswers,
  alcohol: 'noOrRarely',
  profile: { ...emptyProfile, birthYear: 1966, sex: 'female', heightCm: 165, weightKg: 68, wheelchair },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  ...change,
})

const days = Array.from({ length: 30 }, (_, index) => addDays(today, index - 29))
const dailySteps = days.map((date) => ({ date, steps: 9_000 }))
const health: HealthCoverageReport = {
  platform: 'ios',
  generatedAt: now,
  timeZone: 'Europe/London',
  range: createLocalDayRange(30, now),
  permission: { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] },
  days: dailySteps,
  nights: [],
  stepsCoverage: computeStepsCoverage(dailySteps),
  sleepCoverage: computeSleepCoverage([]),
  sources: { steps: [], sleep: [] },
}
const records = days.map((day) => checkInRecord(day, { mood: 4, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }))

const sourcesWith = (wheelchair: boolean | null, change: Partial<DayScoringSources> = {}): DayScoringSources => ({
  answers: answersWith(wheelchair),
  records,
  country: 'GB',
  health,
  weekly: null,
  quitPlan: null,
  tobaccoRow: null,
  readings: null,
  setupDay: '2026-11-20',
  ...change,
})
const liveScore = (sources: DayScoringSources) =>
  calculateCheckInScore(sources.answers, sources.records, { now, country: 'GB', dateKeys: checkInHistoryFor(today), setupDay: sources.setupDay, health: sources.health })
const activityIn = (result: ReturnType<typeof scoreForDay>) => toScoreSnapshotInput(result).pillarFractions.activity

let ids = 0
const setUp = async () => {
  const db = await openAgreedDatabase()
  const repository = createScoreSnapshotRepository(db)
  const store = createScoreSnapshotStore(repository, { now: () => now, newId: () => `s-${(ids += 1)}`, deviceId: 'this-phone', noteScoringAnswers: (values, options) => noteScoringAnswers(db, values, options) })
  const rowOf = async (day: string) => (await repository.listScoreSnapshots(day, day))[0]
  const seed = (day: string, sources: DayScoringSources) => store.save(day, scoreForDay(day, sources))
  /** The answers are noted and the past days scored again, as the app does on each load. */
  const load = async (on: string, sources: DayScoringSources) => {
    const { answers, quitPlan, tobaccoRow, readings } = sources
    const answerChanges = await store.noteAnswers(on, { answers, quitPlan, tobaccoRow, readings })
    if (answerChanges === null) throw new Error('refused')
    await writePastScoreSnapshots(store, [older, yesterday], { loadRecords: async () => records, sources, answerChanges, today: on })
  }
  const show = (result: ReturnType<typeof scoreForDay>, sources: DayScoringSources) =>
    store.saveShown(today, result, { health: sources.health, records, changes: [], isStillLoading: false, isStillCurrent: () => true })
  return { db, store, rowOf, seed, load, show }
}

describe('today', () => {
  it.each([
    ['yes', true],
    ['not answered', null],
  ])('%s: the saved steps give no Activity', (_name, wheelchair) => {
    expect(activityIn(liveScore(sourcesWith(wheelchair)))).toBeUndefined()
  })

  it('no: the same saved steps give Activity at once', () => {
    expect(activityIn(liveScore(sourcesWith(false)))).toBeGreaterThan(0)
  })

  it('without the health agreement nothing is scored, whatever the answer', () => {
    expect(canCalculateScore('declined')).toBe(false)
  })
})

describe('the note of the answers', () => {
  it('keeps yes, no and not answered apart', () => {
    const noted = [true, false, null].map((wheelchair) => scoringAnswerValues({ answers: answersWith(wheelchair), quitPlan: null, tobaccoRow: null, readings: null }).wheelchair)
    expect(new Set(noted).size).toBe(3)
  })
})

describe('past days', () => {
  const before = sourcesWith(false)

  it.each([
    ['still not answered', null],
    ['yes', true],
  ])('%s: a day whose row has Activity keeps it, yesterday too', async (_name, wheelchair) => {
    const { rowOf, seed, load } = await setUp()
    await seed(older, before)
    await seed(yesterday, before)
    const rows = [await rowOf(older), await rowOf(yesterday)]
    expect(rows[1]?.pillarFractions).toHaveProperty('activity')
    await load(today, sourcesWith(wheelchair))
    expect([await rowOf(older), await rowOf(yesterday)]).toMatchObject(rows.map((row) => ({ score: row?.score, pillarFractions: row?.pillarFractions })))
  })

  it.each([
    ['yes to no', true],
    ['not answered to no', null],
  ])('%s: the days before the answer gain no Activity', async (_name, wheelchair) => {
    const { rowOf, seed, load } = await setUp()
    await seed(older, sourcesWith(wheelchair))
    await seed(yesterday, sourcesWith(wheelchair))
    await load(yesterday, sourcesWith(wheelchair))
    await load(today, sourcesWith(false))
    for (const day of [older, yesterday]) expect((await rowOf(day))?.pillarFractions).not.toHaveProperty('activity')
  })

  describe('the first start after the update that keeps "No" and not answered apart', () => {
    // The older app noted both as "false".
    const upgrade = async (profileWrittenOn: Date) => {
      const app = await setUp()
      const values = scoringAnswerValues({ answers: answersWith(false), quitPlan: null, tobaccoRow: null, readings: null })
      const notes = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value, changedOn: '2026-11-20' }]))
      await app.db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [scoringAnswersKey, JSON.stringify({ ...notes, wheelchair: { value: 'false', changedOn: '2026-11-20' } })])
      const { birthYear, sex, heightCm, wheelchair, hideWeight } = answersWith(false).profile
      await createProfileRepository(app.db).save({ birthYear, sex, heightCm, wheelchair, hideWeight }, { updatedAt: profileWrittenOn.toISOString(), newId: () => 'profile-1' })
      return app
    }

    it('a "No" from today, given on another phone, adds Activity to no day before it', async () => {
      const { rowOf, seed, load } = await upgrade(now)
      await seed(older, sourcesWith(null))
      await seed(yesterday, sourcesWith(null))
      await load(today, sourcesWith(false))
      for (const day of [older, yesterday]) expect((await rowOf(day))?.pillarFractions).not.toHaveProperty('activity')
    })

    const lateSteps = { ...health, days: dailySteps.map((entry) => ({ ...entry, steps: 4_000 })) }

    it('a "No" from before: nothing changes, and late steps still count', async () => {
      const { rowOf, seed, load } = await upgrade(new Date(2026, 10, 20, 9, 0))
      await seed(yesterday, sourcesWith(false, { health: lateSteps }))
      const row = await rowOf(yesterday)
      await load(today, sourcesWith(false))
      expect((await rowOf(yesterday))?.pillarFractions.activity).toBeGreaterThan(row!.pillarFractions.activity!)
    })

    it('a "No" from before, with the profile edited today: yesterday keeps the Activity it has', async () => {
      const { rowOf, seed, load } = await upgrade(now)
      await seed(yesterday, sourcesWith(false, { health: lateSteps }))
      const row = await rowOf(yesterday)
      await load(today, sourcesWith(false))
      expect((await rowOf(yesterday))?.pillarFractions).toEqual(row?.pillarFractions)
    })
  })

  it('no to yes, and back to no the same day: past days stay as they were', async () => {
    const { rowOf, seed, load } = await setUp()
    await seed(yesterday, before)
    const row = await rowOf(yesterday)
    await load(yesterday, before)
    await load(today, sourcesWith(true))
    await load(today, before)
    expect((await rowOf(yesterday))?.pillarFractions).toEqual(row?.pillarFractions)
  })
})

describe("today's row when the score goes below 6 areas", () => {
  // Alcohol, Smoke-free, Body, Family and friends and Activity, with Mood: 6.
  const sixAreas = (wheelchair: boolean | null) => {
    const sources = sourcesWith(wheelchair)
    return { sources, result: calculateCheckInScore(sources.answers, records.map((record) => ({ ...record, goodGroups: null, limitAnswer: null })), { now, country: 'GB', dateKeys: checkInHistoryFor(today), setupDay: sources.setupDay, health: sources.health }) }
  }

  it.each([
    ['yes', true],
    ['not answered', null],
  ])('%s: the row goes, also when no steps came from Health', async (_name, wheelchair) => {
    const { rowOf, show } = await setUp()
    const measured = sixAreas(false)
    expect(measured.result).toMatchObject({ measuredCount: 6 })
    await show(measured.result, measured.sources)
    expect(await rowOf(today)).toBeDefined()

    const { result, sources } = sixAreas(wheelchair)
    expect(result).toMatchObject({ measuredCount: 5, score: null })
    await show(result, { ...sources, health: null })
    expect(await rowOf(today)).toBeUndefined()
  })
})
