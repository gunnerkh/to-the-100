import { beforeEach, describe, expect, it } from 'vitest'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import { openMemoryDatabase } from '../testing/testDatabase'
import type { SqlDatabase } from './types'

const name = 'delete_removed_setup_answers'
const version = migrations.find((migration) => migration.name === name)?.version ?? 0
const older = migrations.filter((migration) => migration.version < version)

const answers = {
  version: 1,
  reasons: ['travel'],
  reasonOther: 'to dance',
  mainFocus: 'sleep',
  tobacco: { status: 'current', perDay: 5 },
  baseline: { vegDays: '3-5', closePeople: '1-2', strengthDays: '2+', bloodPressure: 'no' },
  rhythm: { checkInTime: '20:00', reviewDay: 'sun', appLock: true },
}

let db: SqlDatabase

const save = (stored: string, completedAt: string | null = 't1') =>
  db.run("INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, 'done', ?, ?, 't2')", [stored, completedAt])
const row = () => db.getFirst<{ answers: string; completed_at: string | null; updated_at: string }>('SELECT answers, completed_at, updated_at FROM onboarding_state')

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, older)
})

describe('the answers of two removed setup questions (RF-307)', () => {
  it.each([
    ['a finished setup', 't1'],
    ['a setup that is not finished', null],
  ])('%s: both go, every other answer and the times stay, and nothing is queued', async (_name, completedAt) => {
    // No health agreement is stored here: the deletion doesn't ask for one.
    await save(JSON.stringify(answers), completedAt)
    await runMigrations(db, migrations)
    const stored = await row()
    expect(JSON.parse(stored?.answers ?? '')).toEqual({ ...answers, baseline: { closePeople: '1-2', strengthDays: '2+' } })
    expect(stored).toMatchObject({ completed_at: completedAt, updated_at: 't2' })
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })

  it.each([
    ['answers without that page', JSON.stringify({ version: 1, mainFocus: 'sleep' })],
    ['damaged answers', '{not json'],
  ])('%s stay as they are', async (_name, stored) => {
    await save(stored)
    await runMigrations(db, migrations)
    expect((await row())?.answers).toBe(stored)
  })

  it('a failed first try changes nothing, and the next start deletes them', async () => {
    await save(JSON.stringify(answers))
    await db.execute("CREATE TRIGGER full_disk BEFORE UPDATE ON onboarding_state BEGIN SELECT RAISE(ABORT, 'disk'); END")
    await expect(runMigrations(db, migrations)).rejects.toThrow()
    expect(JSON.parse((await row())?.answers ?? '')).toEqual(answers)
    await db.execute('DROP TRIGGER full_disk')
    await runMigrations(db, migrations)
    expect(JSON.parse((await row())?.answers ?? '').baseline).toEqual({ closePeople: '1-2', strengthDays: '2+' })
  })
})
