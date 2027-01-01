import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData, syncStateMarkClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import { noteScoringAnswers, type ScoringAnswerValues } from './scoringAnswers'
import { scoringAnswersKey } from './scoringAnswersKey'
import { setupAnswersCopiedKey } from './setupAnswersKeys'
import type { SqlDatabase } from './types'

let db: SqlDatabase

const answers: ScoringAnswerValues = {
  birthYear: '1965',
  sex: '"female"',
  heightCm: '165',
  wheelchair: 'false',
  alcohol: '"yes"',
  tobacco: '["current"]',
  setupWeight: '70',
  setupClosePeople: '"3-5"',
  bloodSugarLeftOut: 'false',
}
const stored = async () => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [scoringAnswersKey]))?.value
const setState = (key: string, value: string) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value])
// Noon, local time: the same check-in day in every time zone the tests run in.
const noonOf = (day: number) => new Date(2026, 11, day, 12, 0).toISOString()

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('the day an answer of the score changed (RF-219)', () => {
  it('knows no change at first, then the day of each change, and keeps it', async () => {
    expect(await noteScoringAnswers(db, answers, { day: '2026-12-20' })).toEqual({})
    const changed = { ...answers, birthYear: '1956' }
    expect(await noteScoringAnswers(db, changed, { day: '2026-12-21' })).toEqual({ birthYear: '2026-12-21' })
    expect(await noteScoringAnswers(db, changed, { day: '2026-12-22' })).toEqual({ birthYear: '2026-12-21' })
    // A long flight to an earlier time zone, or a clock moved back: the day stays.
    expect(await noteScoringAnswers(db, changed, { day: '2026-12-20' })).toEqual({ birthYear: '2026-12-21' })
    expect(await noteScoringAnswers(db, { ...changed, birthYear: '1957' }, { day: '2026-12-20' })).toEqual({ birthYear: '2026-12-21' })
  })

  it.each([
    ['tobacco', `INSERT INTO tobacco (id, status, products, updated_at) VALUES ('t', 'former', '[]', ?)`],
    ['alcohol', `INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('a', 'alcohol', 'noOrRarely', ?)`],
    ['heightCm', `INSERT INTO profile (id, height_cm, updated_at) VALUES ('p', 180, ?)`],
    ['bloodSugarLeftOut', `INSERT INTO health_number_settings (id, blood_sugar_left_out, blood_sugar_left_out_on, updated_at) VALUES ('h', 1, '2026-12-21', ?)`],
  ] as const)("another phone's %s, given yesterday and pulled today, counts from yesterday", async (name, insert) => {
    await noteScoringAnswers(db, answers, { day: '2026-12-20' })
    await db.run(insert, [noonOf(21)])
    expect(await noteScoringAnswers(db, { ...answers, [name]: '"new"' }, { day: '2026-12-22' })).toEqual({ [name]: '2026-12-21' })
  })

  it('the first note takes the day each row was last written, never a later one, and nothing for an answer with no row', async () => {
    await db.run("INSERT INTO tobacco (id, status, products, updated_at) VALUES ('t', 'former', '[]', ?)", [noonOf(18)])
    await db.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('a', 'alcohol', 'yes', ?)", [noonOf(23)])
    const changes = { tobacco: '2026-12-18', alcohol: '2026-12-22' }
    expect(await noteScoringAnswers(db, answers, { day: '2026-12-22' })).toEqual(changes)
    expect(await noteScoringAnswers(db, answers, { day: '2026-12-23' })).toEqual(changes)
  })

  describe('"Leave blood sugar out of my score"', () => {
    const saveSettings = (leftOutOn: string | null, updatedAt: string) =>
      db.run('INSERT INTO health_number_settings (id, blood_sugar_left_out, blood_sugar_left_out_on, updated_at) VALUES (?, ?, ?, ?)', ['h', leftOutOn === null ? 0 : 1, leftOutOn, updatedAt])

    it('counts from the day it was left out, not from a later change of a unit; a calendar day after midnight is the check-in day', async () => {
      await saveSettings('2026-12-20', noonOf(22))
      expect(await noteScoringAnswers(db, { ...answers, bloodSugarLeftOut: 'true' }, { day: '2026-12-22' })).toEqual({ bloodSugarLeftOut: '2026-12-20' })

      await db.run('DELETE FROM sync_state')
      await db.run('DELETE FROM health_number_settings')
      await saveSettings('2026-12-21', new Date(2026, 11, 21, 1, 0).toISOString())
      expect(await noteScoringAnswers(db, { ...answers, bloodSugarLeftOut: 'true' }, { day: '2026-12-22' })).toEqual({ bloodSugarLeftOut: '2026-12-20' })
    })

    it('turned back on: the day the row was last written, also at the first note', async () => {
      await saveSettings(null, noonOf(21))
      expect(await noteScoringAnswers(db, answers, { day: '2026-12-22' })).toEqual({ bloodSugarLeftOut: '2026-12-21' })
    })
  })

  it('an alcohol answer with no row has no date: it counts from the day it is seen', async () => {
    await noteScoringAnswers(db, answers, { day: '2026-12-20' })
    expect(await noteScoringAnswers(db, { ...answers, alcohol: '"noOrRarely"' }, { day: '2026-12-22' })).toEqual({ alcohol: '2026-12-22' })
  })

  it('a deleted setup weight is a change; the one-time copy, which moves it to a dated answer, is not', async () => {
    const without = { ...answers, setupWeight: 'null', setupClosePeople: 'null' }
    await noteScoringAnswers(db, answers, { day: '2026-12-20' })
    expect(await noteScoringAnswers(db, without, { day: '2026-12-21' })).toEqual({ setupWeight: '2026-12-21', setupClosePeople: '2026-12-21' })

    await db.run('DELETE FROM sync_state')
    await noteScoringAnswers(db, answers, { day: '2026-12-20' })
    await setState(setupAnswersCopiedKey, '1')
    expect(await noteScoringAnswers(db, without, { day: '2026-12-21' })).toEqual({})
  })

  it('reads an unreadable value as the first start', async () => {
    for (const bad of ['not json', '[]', '{"birthYear":{"value":1965}}']) {
      await setState(scoringAnswersKey, bad)
      expect(await noteScoringAnswers(db, answers, { day: '2026-12-21' })).toEqual({})
    }
  })

  it('without a valid health agreement nothing is noted, and it says so (RF-250)', async () => {
    await storeHealthYes(db, { granted: false, recordedAt: '2026-12-19T09:00:00.000Z' })
    expect(await noteScoringAnswers(db, answers, { day: '2026-12-20' })).toBeNull()
    expect(await stored()).toBeUndefined()
    expect(await noteScoringAnswers(db, answers, { day: '2026-12-20', checkHealthAgreement: async () => null })).toEqual({})
  })

  it('stays on the phone, goes with "Delete my health information", and is not stored again from answers read before it', async () => {
    await noteScoringAnswers(db, answers, { day: '2026-12-20', unlessHealthErasedSince: 0 })
    expect(await stored()).toBeDefined()
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    expect(syncStateMarkClasses[scoringAnswersKey]).toBe('health')
    await eraseHealthData(db, { at: '2026-12-21T09:00:00.000Z', serverErasePending: false })
    expect(await stored()).toBeUndefined()
    expect(await noteScoringAnswers(db, answers, { day: '2026-12-21', unlessHealthErasedSince: 0 })).toEqual({})
    expect(await stored()).toBeUndefined()
  })
})
