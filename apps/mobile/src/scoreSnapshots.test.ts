import { checkInDayFor, currentScoringConfig, type StoredHealthReading } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import {
  createScoreSnapshotRepository,
  createSyncOutboxRepository,
  type CheckInRecord,
  type PeriodicAnswerRecord,
  type ScoreChange,
  type SqlDatabase,
  type WeeklyAnswersRecord,
  unreadableChangesDay,
} from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { calculateCheckInScore, checkInHistoryFor } from './checkInScore'
import { checkInRecord } from './checkInTestHarness'
import { emptyAnswers, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import {
  areasPastDayKeeps,
  checkInDayEnd,
  createScoreSnapshotStore,
  daysAfterWeeklyChanges,
  daysToFollow,
  followDeletions,
  pastDaysFloorFor,
  pastDaysToRewrite,
  scoreForDay,
  toScoreSnapshotInput,
  weeklyAnswerSaves,
  writePastScoreSnapshots,
  type DayScoringSources,
} from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { weeklyScoringSources, type WeeklyScoringData } from './weeklyReviewScore'

// RF-23 PR C (docs/architecture/rf-23-score-snapshots-plan.md section 3, Hirao's Q3): the day's score the writer
// stores, the days that are scored again and the writes over the real phone table.

const today = '2026-12-16'
// What useCheckInState scores with in the afternoon of `today`.
const liveNow = new Date(2026, 11, 16, 15, 0)

const answers: OnboardingAnswers = {
  ...emptyAnswers,
  alcohol: 'yes',
  profile: { ...emptyProfile, birthYear: 1966, sex: 'female', heightCm: 165, weightKg: 68, wheelchair: false },
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], smokeAtHome: false },
}

// 37 days of check-ins (a past day needs the 30 days before it). Today's answers differ from the others, so a
// cut-off a day early changes the score.
const records: CheckInRecord[] = Array.from({ length: 37 }, (_, index) => {
  const day = addDays(today, index - 36)
  const isToday = day === today
  return checkInRecord(day, {
    mood: isToday ? 5 : 2 + (index % 3),
    drinks: isToday ? 4 : index % 2,
    goodGroups: isToday ? ['vegetables', 'fruit', 'fishSeafood', 'wholeGrains'] : ['vegetables'],
    limitAnswer: false,
    rested: isToday ? 5 : 3,
    smokeFree: true,
  })
})

// 30 calendar days of steps and nights ending today, as readHealthCoverageReport returns them.
const healthDays = Array.from({ length: 30 }, (_, index) => addDays(today, index - 29))
const health = {
  days: healthDays.map((date, index) => ({ date, steps: date >= addDays(today, -1) ? 15_000 : 4_000 + index * 150 })),
  nights: healthDays.map((date, index) => ({
    date,
    sessionCount: 1,
    asleepMinutes: date >= addDays(today, -1) ? 540 : 360 + (index % 4) * 20,
    inBedMinutes: 600,
    sourceIds: [],
  })),
} as unknown as HealthCoverageReport

const week = (weekStart: string, overrides: Partial<WeeklyAnswersRecord> = {}): WeeklyAnswersRecord => ({
  id: `w-${weekStart}`,
  weekStart,
  completedAt: 't',
  updatedAt: 't',
  socialDays: 3,
  callShare: 0,
  strengthDays: 2,
  sittingHours: 6,
  tvHours: 2,
  cigarettes: null,
  ...overrides,
})

const periodic = (answerType: PeriodicAnswerRecord['answerType'], answeredOn: string, value: number): PeriodicAnswerRecord => ({
  id: `p-${answerType}-${answeredOn}`,
  answerType,
  answeredOn,
  value,
  itemAnswers: null,
  updatedAt: 't',
})

const weekly: WeeklyScoringData = {
  weeks: [week('2026-12-07')],
  // Today's WHO-5 must count today and not before.
  periodic: [periodic('purpose', '2026-12-10', 3), periodic('who5', '2026-12-01', 8), periodic('who5', today, 22)],
}

// An active plan that quit yesterday: points start today (decision 54), so a `now` on the wrong day changes the score.
const sources: DayScoringSources = {
  answers,
  records,
  country: 'GB',
  health,
  weekly,
  quitPlan: { status: 'active', quitDate: addDays(today, -1) },
  tobaccoRow: null,
  // Saved today with an earlier date: a cut-off a day early leaves it out.
  readings: { bloodSugarLeftOut: false, readings: [{ id: 'pressure', marker: 'blood_pressure', measuredOn: '2026-12-13', savedAt: liveNow.toISOString(), inTargetRange: 'yes' }] },
  setupDay: '2026-11-01',
}

// The live score exactly as useCheckInState calculates it: the 30 loaded days, the time now, and the same sources.
const liveScore = ({ now = liveNow, history = checkInHistoryFor(today) }: { now?: Date; history?: readonly string[] } = {}) =>
  calculateCheckInScore(
    answers,
    records.filter((record) => history.includes(record.day)),
    {
      now,
      country: sources.country,
      dateKeys: history,
      health,
      weekly: weeklyScoringSources(weekly, history.at(-1)!, answers.profile.heightCm),
      quitPlan: sources.quitPlan,
      tobaccoRow: null,
      readings: sources.readings,
      setupDay: '2026-11-01',
    },
  )

describe('the Q3 gate: today scored as a past day equals the live score', () => {
  it('scores today at its end, from data cut off at today, exactly as the live score does', () => {
    const live = liveScore()
    // The fixture has a number, so the comparison is about a stored row, not two nulls.
    expect(live.score).not.toBeNull()
    expect(scoreForDay(today, sources)).toEqual(live)
  })

  it('has a fixture that sees a cut-off or a `now` one day early (so the gate is not passing by accident)', () => {
    const live = liveScore()
    // Data cut off at yesterday: today's check-in and Health are left out.
    expect(liveScore({ history: checkInHistoryFor(addDays(today, -1)) }).score).not.toBe(live.score)
    // `now` at yesterday's end: the quit plan is still on its quit date.
    expect(liveScore({ now: checkInDayEnd(addDays(today, -1)) }).score).not.toBe(live.score)
  })
})

describe('a past day scored again', () => {
  const day = addDays(today, -2)

  it('ignores everything after the day: later check-ins, steps, nights and periodic answers', () => {
    const before = scoreForDay(day, sources)
    const later = (date: string) => date > day
    const changed: DayScoringSources = {
      ...sources,
      records: records.map((record) => (later(record.day) ? { ...record, mood: 1, drinks: 12, goodGroups: [] } : record)),
      health: {
        ...health,
        // The day after included: at the day's end its steps are "today, still going" and never counted.
        days: health.days.map((entry) => (later(entry.date) ? { ...entry, steps: 0 } : entry)),
        nights: health.nights.map((entry) => (later(entry.date) ? { ...entry, asleepMinutes: 60 } : entry)),
      },
      weekly: { ...weekly, periodic: [...weekly.periodic, periodic('purpose', addDays(day, 1), 1)] },
    }
    expect(scoreForDay(day, changed)).toEqual(before)
  })

  it("counts the day's own check-in and steps", () => {
    const before = scoreForDay(day, sources)
    const onTheDay: DayScoringSources = {
      ...sources,
      records: records.map((record) => (record.day === day ? { ...record, mood: 5, drinks: 12 } : record)),
    }
    expect(scoreForDay(day, onTheDay)).not.toEqual(before)
    const steps: DayScoringSources = {
      ...sources,
      health: { ...health, days: health.days.map((entry) => (entry.date === day ? { ...entry, steps: 30_000 } : entry)) },
    }
    expect(scoreForDay(day, steps).pillars.find((pillar) => pillar.id === 'activity')).not.toEqual(
      before.pillars.find((pillar) => pillar.id === 'activity'),
    )
  })

  it('uses the quit plan as it stood on that day: before the quit day ended, no smoke-free points yet', () => {
    const quitDay = addDays(today, -1)
    expect(scoreForDay(quitDay, sources).pillars.find((pillar) => pillar.id === 'smokeFree')?.earned).toBe(0)
    expect(scoreForDay(today, sources).pillars.find((pillar) => pillar.id === 'smokeFree')?.earned).toBeGreaterThan(0)
  })

  it('"No or rarely" chosen today: every past day keeps the Alcohol points of its own drinks (scoring spec 6.8)', () => {
    const changed = { ...sources, answers: { ...answers, alcohol: 'noOrRarely' as const } }
    const alcoholOn = (day: string, from: DayScoringSources) => scoreForDay(day, from).pillars.find((pillar) => pillar.id === 'alcohol')
    for (let back = 7; back >= 0; back -= 1) {
      const day = addDays(today, -back)
      expect(alcoholOn(day, changed)).toEqual(alcoholOn(day, sources))
      expect(alcoholOn(day, changed)?.fraction).toBeLessThan(1)
    }
    // The last drink is today's: the 6 days after it are not measured or below full, the 7th has full points.
    expect(alcoholOn(addDays(today, 6), changed)?.measured).toBe(false)
    expect(alcoholOn(addDays(today, 7), changed)?.fraction).toBe(1)
  })
})

describe('health readings on a past day (2h)', () => {
  const healthNumbersOn = (day: string, readings: StoredHealthReading[], bloodSugarLeftOut = false) =>
    scoreForDay(day, { ...sources, readings: { readings, bloodSugarLeftOut } }).pillars.find((pillar) => pillar.id === 'healthNumbers')?.fraction
  const reading = (change: Partial<StoredHealthReading>): StoredHealthReading => ({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-01', savedAt: new Date(2026, 11, 8, 12, 0).toISOString(), inTargetRange: 'yes', ...change })

  it('counts from the day it was both measured and saved', () => {
    expect([7, 8, 9].map((day) => healthNumbersOn(`2026-12-0${day}`, [reading({})]))).toEqual([null, 1, 1])
    // Saved before 04:00: still the check-in day before.
    expect([7, 8].map((day) => healthNumbersOn(`2026-12-0${day}`, [reading({ savedAt: new Date(2026, 11, 8, 3, 59).toISOString() })]))).toEqual([1, 1])
  })

  it('a "No" saved later leaves the days before it as they were', () => {
    const no = reading({ id: 'b', measuredOn: '2026-12-02', savedAt: new Date(2026, 11, 9, 12, 0).toISOString(), inTargetRange: 'no' })
    expect([8, 9].map((day) => healthNumbersOn(`2026-12-0${day}`, [reading({}), no]))).toEqual([1, null])
  })

  it('leaves blood sugar out', () => {
    expect(healthNumbersOn('2026-12-09', [reading({ marker: 'hba1c' })])).toBe(1)
    expect(healthNumbersOn('2026-12-09', [reading({ marker: 'hba1c' })], true)).toBeNull()
  })
})

describe('checkInDayEnd', () => {
  it('is one millisecond before the next 04:00, so it still belongs to the day', () => {
    const end = checkInDayEnd(today)
    expect(end).toEqual(new Date(2026, 11, 17, 3, 59, 59, 999))
    expect(checkInDayFor(end)).toBe(today)
    expect(checkInDayFor(new Date(end.getTime() + 1))).toBe(addDays(today, 1))
  })
})

describe('toScoreSnapshotInput', () => {
  it('keeps measured pillars only (an unmeasured one is absent, never 0) and the config version', () => {
    const result = scoreForDay(today, sources)
    const input = toScoreSnapshotInput(result)
    const measured = result.pillars.filter((pillar) => pillar.measured)
    expect(Object.keys(input.pillarFractions).sort()).toEqual(measured.map((pillar) => pillar.id).sort())
    expect(input).toMatchObject({ score: result.score, measuredCount: result.measuredCount, configVersion: currentScoringConfig.version })
    for (const pillar of result.pillars.filter((entry) => !entry.measured)) expect(input.pillarFractions).not.toHaveProperty(pillar.id)
  })
})

describe('pastDaysToRewrite', () => {
  const bounds = { today, onboardingDay: null, floorDay: null }
  const lastDays = [-8, -7, -6, -5, -4, -3, -2, -1, 0].map((back) => addDays(today, back))

  it('keeps the 7 days before today, each once, never today', () => {
    expect(pastDaysToRewrite([...lastDays, addDays(today, -1)], bounds)).toEqual(lastDays.slice(1, 8))
  })

  it('never a day before onboarding', () => {
    expect(pastDaysToRewrite(lastDays, { ...bounds, onboardingDay: addDays(today, -2) })).toEqual([addDays(today, -2), addDays(today, -1)])
  })

  it("never a day on or before the Health import floor's day (an erased day is not rescored)", () => {
    expect(pastDaysToRewrite(lastDays, { ...bounds, floorDay: addDays(today, -3) })).toEqual([addDays(today, -2), addDays(today, -1)])
    expect(pastDaysToRewrite(lastDays, { ...bounds, floorDay: today })).toEqual([])
  })
})

describe('pastDaysFloorFor', () => {
  it("is the floor's local day (as the Health import skips it whole), none without an erase, and no writes when unknown", () => {
    expect(pastDaysFloorFor({ canReadHealth: true, healthImportSince: new Date(2026, 11, 14, 23, 30).toISOString() })).toEqual({ canWrite: true, floorDay: '2026-12-14' })
    expect(pastDaysFloorFor({ canReadHealth: true, healthImportSince: null })).toEqual({ canWrite: true, floorDay: null })
    expect(pastDaysFloorFor({ canReadHealth: false, reason: 'offline' })).toEqual({ canWrite: false })
  })
})

describe('daysAfterWeeklyChanges (RF-113 1)', () => {
  const saves = (data: WeeklyScoringData) => weeklyAnswerSaves(data)
  // Today is 16 Dec; the window is 9 to 15 Dec.
  it('a week filed late counts from its review day (weekStart + 6) to yesterday; no change, no days', () => {
    const before = saves({ weeks: [week('2026-12-01')], periodic: [] })
    const after = saves({ weeks: [week('2026-12-01'), week('2026-12-07', { updatedAt: 't2' })], periodic: [] })
    expect(daysAfterWeeklyChanges(before, after, today)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15'])
    expect(daysAfterWeeklyChanges(after, after, today)).toEqual([])
  })

  it('an edited or removed week, and a periodic answer from its day; never before the 7-day window or on today', () => {
    const before = saves({ weeks: [week('2026-11-24'), week('2026-12-07')], periodic: [periodic('purpose', '2026-12-14', 3)] })
    expect(daysAfterWeeklyChanges(before, saves({ weeks: [week('2026-11-24', { updatedAt: 't2' }), week('2026-12-07')], periodic: [periodic('purpose', '2026-12-14', 3)] }), today)).toEqual([
      '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15',
    ])
    expect(daysAfterWeeklyChanges(before, saves({ weeks: [week('2026-11-24')], periodic: [periodic('purpose', '2026-12-14', 3)] }), today)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15'])
    expect(daysAfterWeeklyChanges(before, saves({ weeks: [week('2026-11-24'), week('2026-12-07')], periodic: [{ ...periodic('purpose', '2026-12-14', 4), updatedAt: 't2' }] }), today)).toEqual(['2026-12-14', '2026-12-15'])
    // This week's own review is today: only today's live score counts it.
    expect(daysAfterWeeklyChanges(before, saves({ weeks: [week('2026-11-24'), week('2026-12-07'), week('2026-12-10')], periodic: [periodic('purpose', '2026-12-14', 3)] }), today)).toEqual([])
  })
})

describe('the store holds past days until the first full pull (RF-113 2)', () => {
  it('cannot write past days before it, whatever the floor; the floor applies after it', async () => {
    const repository = createScoreSnapshotRepository(await openAgreedDatabase())
    let pulled = false
    const floorAt = new Date(2026, 11, 14, 9, 0).toISOString()
    const store = createScoreSnapshotStore(repository, {
      now: () => new Date(),
      newId: () => 'id',
      readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: floorAt }),
      hasFinishedFirstPull: async () => pulled,
    })
    expect(await store.pastDaysFloor()).toEqual({ canWrite: false })
    pulled = true
    expect(await store.pastDaysFloor()).toEqual({ canWrite: true, floorDay: '2026-12-14' })
    const phoneOnly = createScoreSnapshotStore(repository, { now: () => new Date(), newId: () => 'id' })
    expect(await phoneOnly.pastDaysFloor()).toEqual({ canWrite: true, floorDay: null })
  })
})

describe('the areas a past day keeps (RF-219, RF-234)', () => {
  const day = '2026-12-15'
  const noSetupWeight = { ...sources, answers: { ...answers, profile: { ...answers.profile, weightKg: null } } }
  const keptFor = (on: string, from: DayScoringSources, changes: Parameters<typeof areasPastDayKeeps>[2] = {}) =>
    Object.fromEntries(areasPastDayKeeps(on, from, changes, scoreForDay(on, from)))
  // Health numbers is measured on every day here, so it gives no reason of its own.
  const yes: StoredHealthReading = { id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-20', savedAt: new Date(2026, 10, 20, 12, 0).toISOString(), inTargetRange: 'yes' }
  const measured = { readings: { readings: [yes], bloodSugarLeftOut: false } }
  const kept = (data: Partial<WeeklyScoringData>, { changes = {}, from = noSetupWeight, on = day }: { changes?: Parameters<typeof areasPastDayKeeps>[2]; from?: DayScoringSources; on?: string } = {}) =>
    keptFor(on, { ...from, ...measured, weekly: { weeks: [], periodic: [], ...data } }, changes)
  const replacedOn12 = { healthWeights: [{ day: today, kg: 70 }], replacedHealthWeightDays: ['2026-12-12'] }

  it.each<[string, Partial<WeeklyScoringData>, object]>([
    ['nothing changed', { healthWeights: [{ day: '2026-12-12', kg: 70 }] }, {}],
    ['its weight was replaced by a newer one', replacedOn12, { body: ['weightReplaced'] }],
    ['the newer weight was deleted in our app since', { deletedHealthWeightDays: [today], replacedHealthWeightDays: ['2026-12-12'] }, { body: ['weightReplaced'] }],
    ['the replaced weight is from after the day', { healthWeights: [{ day: '2026-12-17', kg: 70 }], replacedHealthWeightDays: [today] }, {}],
    ['a weight that still counts is newer than the replaced one', { healthWeights: [{ day: '2026-12-14', kg: 70 }], replacedHealthWeightDays: ['2026-12-12'] }, {}],
    ['a typed weight of the same day counts instead', { ...replacedOn12, periodic: [periodic('weight', '2026-12-12', 71)] }, {}],
    ['a typed weight is older than the replaced one', { ...replacedOn12, periodic: [periodic('weight', '2026-12-11', 71)] }, { body: ['weightReplaced'] }],
    ['its own weight was deleted in our app, an older one replaced', { ...replacedOn12, deletedHealthWeightDays: ['2026-12-14'] }, {}],
    ['its own weight is gone from the health app, though a later day has one', { ...replacedOn12, justDeleted: { weightDays: ['2026-12-12'], waistDays: [] } }, {}],
    ['a weight older than its own was deleted', { ...replacedOn12, justDeleted: { weightDays: ['2026-12-10'], waistDays: [] } }, { body: ['weightReplaced'] }],
    ['its waist was deleted', { ...replacedOn12, justDeleted: { weightDays: [], waistDays: ['2026-12-10'] } }, {}],
    ['an older waist than its own was deleted', { ...replacedOn12, periodic: [periodic('waist', '2026-12-11', 80)], justDeleted: { weightDays: [], waistDays: ['2026-12-10'] } }, { body: ['weightReplaced'] }],
    ['the replaced weight was too old to count', { healthWeights: [{ day: today, kg: 70 }], replacedHealthWeightDays: ['2026-09-15'] }, {}],
  ])('%s', (_name, data, expected) => {
    expect(kept(data)).toEqual(expected)
  })

  it("setup's weight counts from the day setup finished", () => {
    expect(kept(replacedOn12, { from: { ...sources, setupDay: '2026-12-13' } })).toEqual({})
    expect(kept(replacedOn12, { from: sources })).toEqual({ body: ['weightReplaced'] })
  })

  it('names every reason; a deletion wins over a changed answer too', () => {
    const changes = { heightCm: today, alcohol: today }
    expect(kept(replacedOn12, { changes })).toEqual({ body: ['answerChanged', 'weightReplaced'], alcohol: ['answerChanged'] })
    expect(kept({ justDeleted: { weightDays: ['2026-12-12'], waistDays: [] } }, { changes })).toEqual({ alcohol: ['answerChanged'] })
  })

  it('without the weekly data only the changed answers count', () => {
    expect(keptFor(day, { ...sources, ...measured, weekly: null }, { alcohol: today })).toEqual({ alcohol: ['answerChanged'] })
  })

  it.each<[string, HealthCoverageReport | null, object]>([
    ['Health returned nothing, or the read failed', null, { activity: ['healthTypeEmpty'], sleep: ['healthTypeEmpty'] }],
    ['no steps at all', { ...health, days: health.days.map((entry) => ({ ...entry, steps: null })) }, { activity: ['healthTypeEmpty'] }],
    ['no nights at all', { ...health, nights: [] }, { sleep: ['healthTypeEmpty'] }],
    ['both came', health, {}],
  ])('%s: the area measured with it stays (RF-223)', (_name, report, expected) => {
    expect(keptFor(day, { ...sources, ...measured, weekly: null, health: report })).toEqual(expected)
  })

  describe('Health numbers', () => {
    const at = (onDay: number, hour = 12) => new Date(2026, 11, onDay, hour, 0).toISOString()
    const keptWith = (reading: Partial<StoredHealthReading>, justDeletedDays?: string[], changes = {}) =>
      keptFor(day, { ...sources, weekly: null, readings: { readings: [{ ...yes, ...reading }], bloodSugarLeftOut: false, justDeletedDays } }, changes)
    const no = { inTargetRange: 'no', changedAt: at(16) } as const

    it('stays when nothing was deleted, or only something saved after the day', () => {
      expect(keptWith(no)).toEqual({ healthNumbers: ['noReadingDeleted'] })
      expect(keptWith(no, [today])).toEqual({ healthNumbers: ['noReadingDeleted'] })
      expect(keptWith({})).toEqual({})
    })

    it.each<[string, Partial<StoredHealthReading>, object]>([
      ['nothing else explains it', { savedAt: at(16), changedAt: at(16) }, {}],
      ['another was changed to "No" after the day', no, { healthNumbers: ['readingCorrected'] }],
      ['another was changed to "Not sure" after the day', { ...no, inTargetRange: 'notSure' }, { healthNumbers: ['readingCorrected'] }],
      ['another got a later day', { measuredOn: today, changedAt: at(16) }, { healthNumbers: ['readingCorrected'] }],
      ['the end of the day is 03:59', { ...no, changedAt: at(16, 3) }, {}],
      ['the other was a "No" before', { ...no, changedAt: at(14) }, {}],
      ['the other was saved after the day', { ...no, savedAt: at(16) }, {}],
      ['the other came from the health app and has no answer', { ...no, inTargetRange: null }, {}],
    ])('one was deleted: %s', (_name, reading, expected) => {
      expect(keptWith(reading, ['2026-12-12'])).toEqual(expected)
    })

    it('a deletion wins over "Leave blood sugar out of my score"', () => {
      const changes = { bloodSugarLeftOut: today }
      expect(keptWith({}, [], changes)).toEqual({ healthNumbers: ['answerChanged'] })
      expect(keptWith({}, ['2026-12-12'], changes)).toEqual({})
    })

    // RF-283: the day before the save, on which the reading may never have counted.
    it('on a day that is only a guess the changed answer keeps the area; without one it is worked out again', () => {
      const kept = (change: ScoreChange, changes = {}) =>
        keptFor(day, followDeletions({ ...sources, weekly: null, readings: { readings: [], bloodSugarLeftOut: true } }, [change], day, true), changes)
      const guess: ScoreChange = { kind: 'readingDeleted', day, token: 'a', isFirstDayGuess: true }
      const changes = { bloodSugarLeftOut: today }
      expect(kept(guess, changes)).toEqual({ healthNumbers: ['answerChanged'] })
      expect(kept(guess)).toEqual({})
      // The day after a guess is certain.
      expect(kept({ ...guess, day: '2026-12-14' }, changes)).toEqual({})
      expect(kept({ ...guess, day: today })).toEqual({ healthNumbers: ['noReadingDeleted'] })
    })
  })
})

describe('the changes past days still follow (RF-223)', () => {
  const change = (kind: ScoreChange['kind'], day: string): ScoreChange => ({ kind, day, token: `${kind}-${day}` })
  const unreadable = change('weightDeleted', unreadableChangesDay)
  const data: WeeklyScoringData = { weeks: [], periodic: [] }

  const readings = { readings: [], bloodSugarLeftOut: false }
  const deletedIn = (changes: ScoreChange[], isOwnRow: boolean) => {
    const followed = followDeletions({ weekly: data, readings }, changes, '2026-12-15', isOwnRow)
    return { ...followed.weekly?.justDeleted, readingDays: followed.readings?.justDeletedDays }
  }

  it('a deleted weight, waist, night or reading on its day; a late reading is none of them', () => {
    const changes = [change('weightDeleted', '2026-12-14'), change('waistDeleted', '2026-12-11'), change('readingDeleted', '2026-12-13'), change('sleepCleared', '2026-12-10'), change('readingArrived', '2026-12-12')]
    expect(deletedIn(changes, true)).toEqual({ weightDays: ['2026-12-14'], waistDays: ['2026-12-11'], nights: ['2026-12-10'], readingDays: ['2026-12-13'] })
    expect(followDeletions({ weekly: null, readings: null }, changes, '2026-12-15', true)).toEqual({ weekly: null, readings: null })
  })

  it("a list that can't be read: the day's own weight and reading count as deleted on this phone's row only", () => {
    const both = [unreadable, change('readingDeleted', unreadableChangesDay)]
    expect(deletedIn(both, true)).toEqual({ weightDays: ['2026-12-15'], waistDays: [], nights: [], readingDays: ['2026-12-15'] })
    expect(deletedIn(both, false)).toEqual({ weightDays: [], waistDays: [], nights: [], readingDays: [] })
  })

  it("marks the days with a row from the change to yesterday, at most 7 back; of an unreadable list only this phone's", async () => {
    const repository = createScoreSnapshotRepository(await openAgreedDatabase())
    const store = createScoreSnapshotStore(repository, { now: () => liveNow, newId: () => 'id', deviceId: 'phone-a' })
    const row = { score: 70, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { mood: 0.5 } }
    await repository.putSyncRecords(
      ([['2026-12-08', 'phone-a'], ['2026-12-10', 'phone-a'], ['2026-12-14', 'phone-b'], ['2026-12-15', 'phone-a'], [today, 'phone-a']] as const).map(([day, deviceId]) => ({
        id: day, day, deviceId, updatedAt: 't', deleted: false, ...row,
      })),
    )
    expect(await daysToFollow(store, [change('weightDeleted', '2026-12-13')], today)).toEqual(['2026-12-14', '2026-12-15'])
    expect(await daysToFollow(store, [change('weightDeleted', '2026-11-01')], today)).toEqual(['2026-12-10', '2026-12-14', '2026-12-15'])
    // A night counts for 7 days: from 4 December to the 10th.
    expect(await daysToFollow(store, [change('sleepCleared', '2026-12-04')], today)).toEqual(['2026-12-10'])
    expect(await daysToFollow(store, [change('sleepCleared', unreadableChangesDay)], today)).toEqual(['2026-12-10', '2026-12-15'])
    // One saved today or dated later, and the oldest day a reading can mark.
    expect(await daysToFollow(store, [change('readingArrived', today), change('readingArrived', '2026-12-18')], today)).toEqual([])
    expect(await daysToFollow(store, [change('readingArrived', '2026-11-01')], today)).toEqual(['2026-12-10', '2026-12-14', '2026-12-15'])
    expect(await daysToFollow(store, [unreadable], today)).toEqual(['2026-12-10', '2026-12-15'])
    expect(await daysToFollow(store, [], today)).toEqual([])
  })
})

describe('writing past days to the phone table', () => {
  let db: SqlDatabase
  let ids = 0
  const at = '2026-12-16T14:00:00.000Z'
  const setUp = async () => {
    db = await openAgreedDatabase()
    const repository = createScoreSnapshotRepository(db)
    const onSaved = jest.fn()
    const store = createScoreSnapshotStore(repository, { now: () => new Date(at), newId: () => `s-${(ids += 1)}`, deviceId: 'phone-a', onSaved })
    const loadRecords = jest.fn(async (keys: readonly string[]) => records.filter((record) => keys.includes(record.day)))
    const write = (days: string[]) => writePastScoreSnapshots(store, days, { loadRecords, sources, answerChanges: {} })
    // The app was opened on these days, so they have a row; its number is none their data gives.
    const seedRows = async (days: string[]) => {
      const row = { score: 40, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { mood: 0.1 } }
      await repository.putSyncRecords(days.map((day) => ({ id: `row-${day}`, day, deviceId: 'phone-a', updatedAt: at, deleted: false, ...row })))
    }
    return { repository, store, onSaved, loadRecords, write, seedRows }
  }
  const outboxEntries = async () => (await createSyncOutboxRepository(db).peek(100)).filter((entry) => entry.table === 'score_snapshots')

  beforeEach(() => {
    ids = 0
  })

  it("stores each day's score from that day's data, and queues nothing when written again (idempotent)", async () => {
    const { repository, onSaved, loadRecords, write, seedRows } = await setUp()
    const days = [addDays(today, -2), addDays(today, -1)]
    await seedRows(days)
    expect(await write(days)).toEqual(days)
    // One read covering 30 days before the oldest day.
    expect(loadRecords).toHaveBeenCalledTimes(1)
    expect(loadRecords.mock.calls[0]![0][0]).toBe(checkInHistoryFor(days[0]!)[0])

    const rows = await repository.listScoreSnapshots(days[0]!, days[1]!)
    expect(rows.map(({ day, score, measuredCount, configVersion, pillarFractions }) => ({ day, score, measuredCount, configVersion, pillarFractions }))).toEqual(
      days.map((day) => ({ day, ...toScoreSnapshotInput(scoreForDay(day, sources)) })),
    )
    expect(await outboxEntries()).toHaveLength(2)
    expect(onSaved).toHaveBeenCalledTimes(2)

    await write(days)
    expect(await outboxEntries()).toHaveLength(2)
    expect(onSaved).toHaveBeenCalledTimes(2)
    expect(await db.getAll('SELECT id FROM score_snapshots')).toHaveLength(2)
  })

  it('never rewrites a row from an older scoring config (scoring spec 10)', async () => {
    const { repository, write } = await setUp()
    const day = addDays(today, -1)
    await repository.saveScoreSnapshot(day, { score: 40, measuredCount: 6, configVersion: 'v0', pillarFractions: { sleep: 0.5 } }, { updatedAt: at, newId: () => 'old' })
    expect(await write([day])).toEqual([])
    expect(await repository.listScoreSnapshots(day, day)).toMatchObject([{ id: 'old', score: 40, configVersion: 'v0' }])
  })

  it('rewrites a current-config row in place when the day changed', async () => {
    const { repository, write } = await setUp()
    const day = addDays(today, -1)
    await repository.saveScoreSnapshot(day, { score: 40, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { sleep: 0.5 } }, { updatedAt: at, newId: () => 'mine' })
    await write([day])
    expect(await repository.listScoreSnapshots(day, day)).toMatchObject([{ id: 'mine', score: scoreForDay(day, sources).score }])
  })

  it('a day without a row, or with a removed one, stays empty (RF-223)', async () => {
    const { repository, onSaved, write } = await setUp()
    const gone = addDays(today, -1)
    await repository.putSyncRecords([
      { id: 'tomb', updatedAt: at, deleted: true, deviceId: 'phone-b', day: gone, score: null, measuredCount: null, configVersion: null, pillarFractions: {} },
    ])
    expect(await write([addDays(today, -2), gone])).toEqual([])
    expect(await db.getAll('SELECT id, deleted FROM score_snapshots')).toEqual([{ id: 'tomb', deleted: 1 }])
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('a row that sync removes just before the save is not made again', async () => {
    const { repository, store, onSaved, loadRecords, seedRows } = await setUp()
    const day = addDays(today, -1)
    await seedRows([day])
    const removedInBetween: typeof store = {
      ...store,
      isOwnRow: async (row) => {
        const isOwn = await store.isOwnRow(row)
        await repository.putSyncRecords([
          { id: `row-${day}`, updatedAt: at, deleted: true, deviceId: 'phone-b', day, score: null, measuredCount: null, configVersion: null, pillarFractions: {} },
        ])
        return isOwn
      },
    }
    expect(await writePastScoreSnapshots(removedInBetween, [day], { loadRecords, sources, answerChanges: {} })).toEqual([])
    expect(await db.getAll('SELECT id, deleted FROM score_snapshots')).toEqual([{ id: `row-${day}`, deleted: 1 }])
    expect(await outboxEntries()).toEqual([])
    expect(onSaved).not.toHaveBeenCalled()
  })

  it("updates another phone's row for the same day (rekeyed onto one row) instead of adding a second", async () => {
    const { repository, store } = await setUp()
    await repository.putSyncRecords([
      { id: 'server-row', updatedAt: at, deleted: false, deviceId: 'phone-b', day: today, score: 50, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { sleep: 0.5 } },
    ])
    expect(await store.save(today, liveScore())).toBe('updated')
    expect(await db.getAll('SELECT id, deleted FROM score_snapshots')).toEqual([{ id: 'server-row', deleted: 0 }])
    expect(await outboxEntries()).toMatchObject([{ id: 'server-row' }])
  })
})

describe('latestRow: the last stored score Home shows at once (build spec 3.4, RF-119)', () => {
  const save = (repository: ReturnType<typeof createScoreSnapshotRepository>, day: string, score: number) =>
    repository.saveScoreSnapshot(day, { score, measuredCount: 8, configVersion: currentScoringConfig.version, pillarFractions: {} }, { updatedAt: 't', newId: () => `s-${day}` })

  it('is the latest live row on or before the day, and null with none stored', async () => {
    const repository = createScoreSnapshotRepository(await openAgreedDatabase())
    const store = createScoreSnapshotStore(repository, { now: () => new Date(), newId: () => 'id' })
    expect(await store.latestRow('2026-12-10')).toBeNull()

    await save(repository, '2026-12-07', 70)
    await save(repository, '2026-12-09', 72)
    expect(await store.latestRow('2026-12-10')).toMatchObject({ day: '2026-12-09', score: 72, measuredCount: 8 })
    // A row after the day (the clock moved back) is skipped.
    expect(await store.latestRow('2026-12-08')).toMatchObject({ day: '2026-12-07', score: 70 })
    expect(await store.latestRow('2026-12-06')).toBeNull()
    // One query with no window (Hirao, #480 review): with the clock moved back, a row older than the 30-day check-in
    // history is found too, as it already was when the clock had not moved.
    await save(repository, '2026-10-01', 65)
    expect(await store.latestRow('2026-12-06')).toMatchObject({ day: '2026-10-01', score: 65 })
  })

  it('skips a deleted row (deleted = 1) and gives the next older live row, or none (Hirao, #480 review)', async () => {
    const db = await openAgreedDatabase()
    const repository = createScoreSnapshotRepository(db)
    const store = createScoreSnapshotStore(repository, { now: () => new Date(), newId: () => 'id' })
    await save(repository, '2026-12-07', 70)
    await save(repository, '2026-12-09', 72)
    const deletedFlag = async (day: string) => (await db.getFirst<{ deleted: number }>('SELECT deleted FROM score_snapshots WHERE day = ?', [day]))?.deleted

    // A delete as sync applies it: the row stays as a tombstone.
    await repository.markDeleted(['s-2026-12-09'])
    expect(await deletedFlag('2026-12-09')).toBe(1)
    expect(await store.latestRow('2026-12-10')).toMatchObject({ day: '2026-12-07', score: 70 })
    // The clock-back path skips it too.
    expect(await store.latestRow('2026-12-09')).toMatchObject({ day: '2026-12-07', score: 70 })

    await repository.markDeleted(['s-2026-12-07'])
    expect(await deletedFlag('2026-12-07')).toBe(1)
    expect(await store.latestRow('2026-12-10')).toBeNull()
  })
})
