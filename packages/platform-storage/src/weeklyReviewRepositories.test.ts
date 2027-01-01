import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createFocusRepository } from './focusRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import type { RecordChangeHook, SqlDatabase } from './types'
import { createWeeklyAnswersRepository } from './weeklyAnswersRepository'
import { createWeeklyReviewStateRepository } from './weeklyReviewStateRepository'

let db: SqlDatabase
let ids = 0
const options = (updatedAt = '2026-11-29T20:00:00.000Z') => ({ updatedAt, newId: () => `id-${(ids += 1)}`, deviceId: 'device-1' })
const week = '2026-11-23'
const changes: { table: string; operation: string; record: Record<string, unknown> }[] = []
const hook: RecordChangeHook = async (_transaction, change) => {
  changes.push(change)
}

beforeEach(async () => {
  ids = 0
  changes.length = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('migration 6', () => {
  it('creates the weekly review tables', async () => {
    const tables = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    expect(tables.map((table) => table.name)).toEqual(expect.arrayContaining(['focus', 'periodic_answers', 'weekly_answers', 'weekly_review_state']))
  })

  it('rejects values outside the backend checks', async () => {
    await expect(db.run("INSERT INTO weekly_answers (id, week_start, social_days, updated_at) VALUES ('a', '2026-11-23', 8, 't')")).rejects.toThrow()
    await expect(
      db.run("INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('b', 'weight', '2026-11-29', 10, 't')"),
    ).rejects.toThrow()
    await expect(
      db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('c', '2026-11-30', 'luck', 'x', 't')"),
    ).rejects.toThrow()
  })
})

describe('weekly answers repository', () => {
  beforeEach(() => storeHealthYes(db))

  it('has no row until the first answer (opening the review creates nothing)', async () => {
    expect(await createWeeklyAnswersRepository(db).loadWeek(week)).toBeNull()
  })

  it('stores only what was answered; everything else stays NULL, and 0 is an answer', async () => {
    const repository = createWeeklyAnswersRepository(db, { onRecordChanged: hook })
    await repository.saveAnswers(week, { socialDays: 0 }, options())
    expect(await repository.loadWeek(week)).toMatchObject({
      socialDays: 0,
      callShare: null,
      strengthDays: null,
      sittingHours: null,
      tvHours: null,
      cigarettes: null,
      completedAt: null,
    })
    expect(changes).toMatchObject([{ table: 'weekly_answers', operation: 'insert', record: { weekStart: week, socialDays: 0, deviceId: 'device-1' } }])
  })

  it('keeps other answers when one changes, and Clear stores NULL', async () => {
    const repository = createWeeklyAnswersRepository(db)
    await repository.saveAnswers(week, { sittingHours: 6.5, tvHours: 2 }, options())
    await repository.saveAnswers(week, { tvHours: null }, options())
    expect(await repository.loadWeek(week)).toMatchObject({ sittingHours: 6.5, tvHours: null })
  })

  it('marks the review done once; a later save keeps the first time (H5)', async () => {
    const repository = createWeeklyAnswersRepository(db, { onRecordChanged: hook })
    await repository.markCompleted(week, '2026-11-29T18:00:00.000Z', options())
    await repository.markCompleted(week, '2026-11-29T19:00:00.000Z', options())
    const record = await repository.loadWeek(week)
    expect(record).toMatchObject({ completedAt: '2026-11-29T18:00:00.000Z', socialDays: null })
    expect(changes.map((change) => change.operation)).toEqual(['insert'])
  })

  it('lists weeks in order', async () => {
    const repository = createWeeklyAnswersRepository(db)
    await repository.saveAnswers('2026-11-23', { socialDays: 3 }, options())
    await repository.saveAnswers('2026-11-16', { socialDays: 2 }, options())
    expect((await repository.listWeeks('2026-11-01', '2026-11-30')).map((record) => record.weekStart)).toEqual(['2026-11-16', '2026-11-23'])
  })
})

describe('periodic answers repository', () => {
  beforeEach(() => storeHealthYes(db))

  it('stores a complete WHO-5 with its item answers', async () => {
    const repository = createPeriodicAnswersRepository(db, { onRecordChanged: hook })
    await repository.saveAnswer({ answerType: 'who5', answeredOn: '2026-11-29', value: 14, itemAnswers: [3, 3, 2, 3, 3] }, options())
    expect(await repository.listAnswers('2026-01-01')).toMatchObject([{ answerType: 'who5', value: 14, itemAnswers: [3, 3, 2, 3, 3] }])
    expect(changes[0]).toMatchObject({ table: 'periodic_answers', operation: 'insert', record: { answerType: 'who5', itemAnswers: [3, 3, 2, 3, 3] } })
  })

  it('updates the same type on the same day instead of adding a row', async () => {
    const repository = createPeriodicAnswersRepository(db)
    await repository.saveAnswer({ answerType: 'groups', answeredOn: '2026-11-29', value: 1, itemAnswers: null }, options())
    await repository.saveAnswer({ answerType: 'groups', answeredOn: '2026-11-29', value: 0, itemAnswers: null }, options())
    expect(await repository.listAnswers('2026-01-01')).toMatchObject([{ answerType: 'groups', value: 0 }])
  })

  it('reads the newest live answer of a type, however old, and never a deleted one', async () => {
    const repository = createPeriodicAnswersRepository(db)
    expect(await repository.listAnswersOf(['weight'])).toEqual([])
    await repository.saveAnswer({ answerType: 'weight', answeredOn: '2024-01-10', value: 60, itemAnswers: null }, options())
    await repository.saveAnswer({ answerType: 'weight', answeredOn: '2025-01-10', value: 50, itemAnswers: null }, options())
    await repository.saveAnswer({ answerType: 'waist', answeredOn: '2026-11-29', value: 80, itemAnswers: null }, options())
    const [latest] = await repository.listAnswersOf(['weight'])
    expect(latest).toMatchObject({ answeredOn: '2025-01-10', value: 50 })
    await repository.deleteAnswer(latest!.id, options())
    expect((await repository.listAnswersOf(['weight']))[0]).toMatchObject({ answeredOn: '2024-01-10', value: 60 })
  })

  it('stores typed weight in kg (H4)', async () => {
    const repository = createPeriodicAnswersRepository(db)
    await repository.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 72.5, itemAnswers: null }, options())
    expect((await repository.listAnswers('2026-11-29'))[0]).toMatchObject({ answerType: 'weight', value: 72.5 })
  })
})

describe('two writes of one tap (RF-250)', () => {
  beforeEach(() => storeHealthYes(db))
  const focus = { weekStart: '2026-12-07', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }
  const rows = (table: string) => db.getAll(`SELECT * FROM ${table}`)

  it('"Save my week" stores next week\'s focus and "done" together', async () => {
    await createWeeklyAnswersRepository(db).markCompleted('2026-11-30', 't', { ...options(), focus })
    expect(await rows('focus')).toMatchObject([{ week_start: '2026-12-07', action: 'sleep.sameBedtime' }])
    expect(await rows('weekly_answers')).toMatchObject([{ week_start: '2026-11-30', completed_at: 't' }])
  })

  it('or neither', async () => {
    await db.run("CREATE TRIGGER no_weeks BEFORE INSERT ON weekly_answers BEGIN SELECT RAISE(ABORT, 'disk'); END")
    await expect(createWeeklyAnswersRepository(db).markCompleted('2026-11-30', 't', { ...options(), focus })).rejects.toThrow()
    expect(await rows('focus')).toEqual([])
  })

  it('an answer and the review state without its draft: both or neither', async () => {
    const save = () =>
      createPeriodicAnswersRepository(db).saveAnswer({ answerType: 'purpose', answeredOn: '2026-11-29', value: 4, itemAnswers: [4, 4] }, { ...options(), reviewState: { key: 'review', value: '{}' } })
    await db.run("CREATE TRIGGER no_answers BEFORE INSERT ON periodic_answers BEGIN SELECT RAISE(ABORT, 'disk'); END")
    await expect(save()).rejects.toThrow()
    expect(await rows('weekly_review_state')).toEqual([])
    await db.run('DROP TRIGGER no_answers')
    await save()
    expect(await rows('periodic_answers')).toHaveLength(1)
    expect(await rows('weekly_review_state')).toMatchObject([{ key: 'review', value: '{}' }])
  })
})

describe('focus repository', () => {
  beforeEach(() => storeHealthYes(db))

  it('saves one live focus per week and replaces it on a second save', async () => {
    const repository = createFocusRepository(db, { onRecordChanged: hook })
    const focus = { weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterDinner', progressDays: 0, dismissedPillars: [] }
    await repository.saveFocus(focus, options())
    await repository.saveFocus({ ...focus, pillar: 'sleep', action: 'sleep.sameBedtime', dismissedPillars: ['activity', 'activity'] }, options())
    expect(await repository.listFocus('2026-11-01', '2026-12-31')).toMatchObject([
      { pillar: 'sleep', action: 'sleep.sameBedtime', dismissedPillars: ['activity'] },
    ])
    expect(changes.map((change) => change.operation)).toEqual(['insert', 'update'])
  })
})

describe('weekly review state repository', () => {
  it('keeps local values by key', async () => {
    await storeHealthYes(db)
    const state = createWeeklyReviewStateRepository(db)
    await state.set('who5.draft', '[5,4]', 't')
    expect(await state.get('who5.draft')).toBe('[5,4]')
    await state.remove('who5.draft')
    expect(await state.get('who5.draft')).toBeNull()
  })

  it('every save needs a valid health agreement (RF-250)', async () => {
    const state = createWeeklyReviewStateRepository(db)
    const save = () => state.set('review', '{"onboardingStrengthWritten":true}', 't')
    await expect(save()).rejects.toMatchObject({ code: 'healthConsentRequired', refusedAs: 'agreementNeeded' })
    expect(await state.get('review')).toBeNull()
    await storeHealthYes(db)
    await save()
    expect(await state.get('review')).not.toBeNull()
  })

  it('writes the typical day to the profile, or keeps it locally without one', async () => {
    await storeHealthYes(db)
    const state = createWeeklyReviewStateRepository(db)
    await state.setTypicalDay('shiftWork', 't')
    expect(await state.getTypicalDay()).toBe('shiftWork')
    await db.run("INSERT INTO profile (id, updated_at) VALUES ('p', 't')")
    await state.setTypicalDay('onFeet', 't2')
    expect(await db.getFirst('SELECT typical_day FROM profile')).toEqual({ typical_day: 'onFeet' })
    expect(await state.getTypicalDay()).toBe('onFeet')
  })
})
