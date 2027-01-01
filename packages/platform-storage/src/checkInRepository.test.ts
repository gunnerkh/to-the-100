import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository, type CheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import { clearScoreChanges, readScoreChanges } from './scoreChanges'
import type { SqlDatabase } from './types'

let db: SqlDatabase
let repository: CheckInRepository
let ids = 0
const options = (updatedAt = '2026-11-29T20:00:00.000Z') => ({ updatedAt, newId: () => `id-${(ids += 1)}` })
const day = '2026-11-29'

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  repository = createCheckInRepository(db)
})

describe('check-in repository', () => {
  it('reads the first live day, or null', async () => {
    const options = { updatedAt: '2026-11-29T10:00:00.000Z', newId: (() => { let id = 0; return () => `first-${(id += 1)}` })() }
    expect(await repository.firstDay()).toBeNull()
    await repository.saveAnswers('2026-11-20', { mood: 3 }, options)
    await repository.saveAnswers('2026-08-01', { mood: 3 }, options)
    expect(await repository.firstDay()).toBe('2026-08-01')
    await repository.deleteDay('2026-08-01', { updatedAt: '2026-11-30T10:00:00.000Z' })
    expect(await repository.firstDay()).toBe('2026-11-20')
  })

  it('knows whether food was logged before a day: both questions, live days only', async () => {
    const before = () => repository.hasFoodBefore(day)
    await repository.saveAnswers('2026-08-01', { goodGroups: ['fruit'] }, options())
    await repository.saveAnswers('2026-08-02', { goodGroups: ['fruit'], limitAnswer: true, limitGroups: [] }, options())
    await repository.saveAnswers(day, { goodGroups: ['fruit'], limitAnswer: false }, options())
    expect(await before()).toBe(false)
    await repository.saveAnswers('2026-08-03', { goodGroups: [], limitAnswer: false }, options())
    expect(await before()).toBe(true)
    await repository.deleteDay('2026-08-03', { updatedAt: '2026-11-30T10:00:00.000Z' })
    expect(await before()).toBe(false)
    await repository.saveAnswers('2026-08-04', { goodGroups: ['fruit'], limitAnswer: true, limitGroups: ['verySalty'] }, options())
    expect(await before()).toBe(true)
  })

  it('onlyIfNoRecord: a day with a check-in stays as it is, and nothing is queued or noted for past scores', async () => {
    const setup = { ...options('2026-11-29T21:00:00.000Z'), onlyIfNoRecord: true }
    await repository.saveAnswers(day, { mood: 2, sleepStart: '2026-11-28T22:00:00.000Z', sleepEnd: '2026-11-29T06:00:00.000Z' }, options())
    await db.run('DELETE FROM sync_outbox')
    await clearScoreChanges(db, await readScoreChanges(db))
    const before = await db.getAll('SELECT * FROM checkins')
    await repository.saveAnswers(day, { mood: 4, drinks: 1, sleepStart: null, sleepEnd: null }, setup)
    expect(await db.getAll('SELECT * FROM checkins')).toEqual(before)
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    expect(await readScoreChanges(db)).toEqual([])
  })

  it('onlyIfNoRecord: a day with no check-in, or only a deleted one, is written and queued', async () => {
    const setup = () => ({ ...options(), onlyIfNoRecord: true })
    await repository.saveAnswers(day, { mood: 4 }, setup())
    expect(await repository.loadDay(day)).toMatchObject({ mood: 4 })
    await repository.deleteDay(day, { updatedAt: '2026-11-29T21:00:00.000Z' })
    await db.run('DELETE FROM sync_outbox')
    await repository.saveAnswers(day, { mood: 5 }, setup())
    expect(await repository.loadDay(day)).toMatchObject({ mood: 5 })
    expect(await db.getAll('SELECT table_name, operation FROM sync_outbox')).toEqual([{ table_name: 'checkins', operation: 'insert' }])
  })

  it('returns null for a day with nothing saved', async () => {
    expect(await repository.loadDay(day)).toBeNull()
  })

  it('stores only what was tapped: every other answer stays NULL, never 0, false or []', async () => {
    await repository.saveAnswers(day, { mood: 4 }, options())

    expect(
      await db.getFirst(
        'SELECT mood, mood_tags, rested, drinks, smoke_free, good_groups, limit_answer, limit_groups, extras, done_at FROM checkins',
      ),
    ).toEqual({
      mood: 4,
      mood_tags: null,
      rested: null,
      drinks: null,
      smoke_free: null,
      good_groups: null,
      limit_answer: null,
      limit_groups: null,
      extras: null,
      done_at: null,
    })
    expect(await repository.loadDay(day)).toMatchObject({ mood: 4, drinks: null, smokeFree: null, goodGroups: null, limitAnswer: null })
  })

  it('keeps 0 drinks, "None of these", "No" and "I slipped" as real answers', async () => {
    await repository.saveAnswers(day, { drinks: 0, goodGroups: [], limitAnswer: false, smokeFree: false }, options())

    expect(await repository.loadDay(day)).toMatchObject({ drinks: 0, goodGroups: [], limitAnswer: false, limitGroups: null, smokeFree: false })
  })

  it('keeps the two food questions apart', async () => {
    await repository.saveAnswers(day, { goodGroups: ['vegetables', 'fishSeafood'] }, options())

    expect(await repository.loadDay(day)).toMatchObject({ goodGroups: ['vegetables', 'fishSeafood'], limitAnswer: null, limitGroups: null })
  })

  it('saves each tap into the same record and keeps earlier answers', async () => {
    await repository.saveAnswers(day, { mood: 2 }, options('t1'))
    await repository.saveAnswers(day, { limitAnswer: true, limitGroups: ['sweetsPastries'] }, options('t2'))
    await repository.saveAnswers(day, { mood: 5, moodTags: ['work'] }, options('t3'))

    expect(await repository.loadDay(day)).toMatchObject({
      id: 'id-1',
      mood: 5,
      moodTags: ['work'],
      limitAnswer: true,
      limitGroups: ['sweetsPastries'],
      updatedAt: 't3',
    })
    expect(await db.getFirst('SELECT count(*) AS rows FROM checkins')).toEqual({ rows: 1 })
  })

  it('rejects limit chips without "Yes"', async () => {
    await expect(repository.saveAnswers(day, { limitAnswer: false, limitGroups: ['verySalty'] }, options())).rejects.toThrow()
    expect(await repository.loadDay(day)).toBeNull()
  })

  it('marks a day done, and clearing every answer makes it not done again', async () => {
    await repository.saveAnswers(day, { mood: 3, drinks: 1 }, options())
    await repository.setDoneAt(day, '2026-11-29T20:01:00.000Z', options())
    expect((await repository.loadDay(day))?.doneAt).toBe('2026-11-29T20:01:00.000Z')

    await repository.saveAnswers(day, { mood: null }, options())
    expect((await repository.loadDay(day))?.doneAt).toBe('2026-11-29T20:01:00.000Z')

    await repository.saveAnswers(day, { drinks: null }, options())
    expect((await repository.loadDay(day))?.doneAt).toBeNull()
  })

  it('lists saved days in a range, oldest first', async () => {
    await repository.saveAnswers('2026-11-29', { drinks: 2 }, options())
    await repository.saveAnswers('2026-11-27', { mood: 3 }, options())
    await repository.saveAnswers('2026-11-20', { mood: 1 }, options())

    expect((await repository.listDays('2026-11-23', '2026-11-29')).map((record) => record.day)).toEqual(['2026-11-27', '2026-11-29'])
  })

  it('keeps the confirmed sleep times and Extras', async () => {
    const sleep = { sleepStart: '2026-11-28T23:30:00.000Z', sleepEnd: '2026-11-29T07:00:00.000Z' }
    await repository.saveAnswers(day, { ...sleep, rested: 4, extras: ['sauna'] }, options())

    expect(await repository.loadDay(day)).toMatchObject({ ...sleep, rested: 4, extras: ['sauna'] })
  })

  it('rejects answers outside their range', async () => {
    await expect(repository.saveAnswers(day, { mood: 6 }, options())).rejects.toThrow()
    await expect(repository.saveAnswers(day, { drinks: 51 }, options())).rejects.toThrow()
    await expect(repository.saveAnswers('29.11.2026', { mood: 3 }, options())).rejects.toThrow()
  })
})
