import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData } from './healthErase'
import { createOnboardingRepository } from './onboardingRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { setupAnswersCopiedKey, setupAnswerUnknownKey, setupAnswerValues, setupQuestions, type SetupQuestionId } from './setupAnswersKeys'
import { countHeldSetupAnswers, createSetupAnswersRepository, type SetupChoiceChanges } from './setupAnswersRepository'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { SqlDatabase } from './types'

// RF-210 part A on the phone (docs/architecture/rf210-answers-sync.md section 3): the one-time copy of the setup answers.

let db: SqlDatabase
let ids = 0

const at = '2026-12-26T09:00:00.000Z'
const setupAt = '2026-12-01T09:00:00.000Z'
const options = () => ({ updatedAt: at, newId: () => `new-${(ids += 1)}`, deviceId: 'phone-a' })

type Drinking = { days: string | null; usual: string | null; most: string | null }

const noDrinking: Drinking = { days: null, usual: null, most: null }

type Held = { alcohol?: string | null; mainFocus?: string | null; weightKg?: number | null; closePeople?: string | null; drinking?: Drinking }

const answersOf = ({ alcohol = null, mainFocus = null, weightKg = null, closePeople = null, drinking = noDrinking }: Held) => ({
  alcohol,
  mainFocus,
  reasons: ['travel'],
  profile: { heightCm: 165, weightKg },
  baseline: { strengthDays: '1', closePeople },
  drinking,
})

const saveSetup = (held: Held, completedAt: string | null = setupAt) =>
  createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(answersOf(held)), completedAt, updatedAt: at })

const all: Held = { alcohol: 'yes', mainFocus: 'sleep', weightKg: 70.5, closePeople: '3-5' }

const stored = async () =>
  JSON.parse((await db.getFirst<{ answers: string }>('SELECT answers FROM onboarding_state'))?.answers ?? '{}') as ReturnType<typeof answersOf>
const periodic = () => db.getAll('SELECT answer_type, answered_on, value FROM periodic_answers WHERE deleted = 0 ORDER BY answer_type, answered_on')
const outbox = () => db.getAll<{ table_name: string; operation: string }>('SELECT table_name, operation FROM sync_outbox ORDER BY sequence')
const isCopied = async () => (await db.getFirst('SELECT 1 FROM sync_state WHERE key = ?', [setupAnswersCopiedKey])) !== null
const fromAccount = (question: SetupQuestionId, answer: string) =>
  createSetupAnswersRepository(db).putSyncRecords([{ id: `server-${question}`, updatedAt: at, deleted: false, deviceId: 'phone-b', question, answer }])
const weightRow = (id: string, day: string, value: number) =>
  db.run("INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES (?, 'weight', ?, ?, ?)", [id, day, value, at])

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('the one-time copy', () => {
  it('writes and queues all four answers, dated the day setup finished, and empties the setup state', async () => {
    await saveSetup(all)
    const repository = createSetupAnswersRepository(db)
    expect(await countHeldSetupAnswers(db)).toBe(4)
    expect(await repository.settleSetupAnswers(options())).toBe('copied')
    expect(await repository.load()).toEqual({ alcohol: 'yes', main_focus: 'sleep' })
    expect(await periodic()).toEqual([
      { answer_type: 'close_people', answered_on: '2026-12-01', value: 3 },
      { answer_type: 'weight', answered_on: '2026-12-01', value: 70.5 },
    ])
    expect(await outbox()).toEqual([
      { table_name: 'setup_answers', operation: 'insert' },
      { table_name: 'setup_answers', operation: 'insert' },
      { table_name: 'periodic_answers', operation: 'insert' },
      { table_name: 'periodic_answers', operation: 'insert' },
    ])
    expect(await stored()).toEqual(answersOf({}))
    expect(await countHeldSetupAnswers(db)).toBe(0)
  })

  it('runs once: an answer deleted later never comes back', async () => {
    await saveSetup(all)
    const repository = createSetupAnswersRepository(db)
    await repository.settleSetupAnswers(options())
    await db.run('UPDATE periodic_answers SET deleted = 1')
    // A screen that still holds the old weight saves.
    await saveSetup(all)
    expect((await stored()).profile.weightKg).toBeNull()
    expect(await repository.settleSetupAnswers(options())).toBe('none')
    expect(await periodic()).toEqual([])
  })

  it("keeps the account's answers, adds the setup weight beside a newer one, and clears the phone's old values", async () => {
    await saveSetup(all)
    await fromAccount('alcohol', 'noOrRarely')
    await weightRow('newer', '2026-12-10', 68)
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await createSetupAnswersRepository(db).load()).toEqual({ alcohol: 'noOrRarely', main_focus: 'sleep' })
    expect(await periodic()).toEqual([
      { answer_type: 'close_people', answered_on: '2026-12-01', value: 3 },
      { answer_type: 'weight', answered_on: '2026-12-01', value: 70.5 },
      { answer_type: 'weight', answered_on: '2026-12-10', value: 68 },
    ])
    expect(await countHeldSetupAnswers(db)).toBe(0)
    expect((await exportLocalData(db)).periodic_answers).toHaveLength(3)
  })

  it.each([70.5, 68])('a weight of %s kg already on the setup day: no second one', async (value) => {
    await saveSetup({ weightKg: 70.5 })
    await weightRow('same-day', '2026-12-01', value)
    await weightRow('newer', '2026-12-10', 69)
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await periodic()).toEqual([
      { answer_type: 'weight', answered_on: '2026-12-01', value },
      { answer_type: 'weight', answered_on: '2026-12-10', value: 69 },
    ])
    expect(await countHeldSetupAnswers(db)).toBe(0)
  })

  it('close people: a newer answer in the account still takes the place of the one from setup', async () => {
    await saveSetup({ closePeople: '3-5' })
    await db.run("INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('newer', 'close_people', '2026-12-10', 1, ?)", [at])
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await periodic()).toEqual([{ answer_type: 'close_people', answered_on: '2026-12-10', value: 1 }])
  })

  it('adds the setup weight beside an older one', async () => {
    await saveSetup({ weightKg: 70 })
    await weightRow('older', '2026-11-10', 72)
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await periodic()).toHaveLength(2)
  })

  it('another weight deleted before the copy leaves the one from setup, which is copied as usual', async () => {
    await saveSetup(all)
    await weightRow('typed', '2026-12-10', 172)
    await createPeriodicAnswersRepository(db).deleteAnswer('typed', { updatedAt: at })
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await periodic()).toEqual([
      { answer_type: 'close_people', answered_on: '2026-12-01', value: 3 },
      { answer_type: 'weight', answered_on: '2026-12-01', value: 70.5 },
    ])
  })

  it('the same weight on the setup day, deleted before the copy, takes the one held from setup with it', async () => {
    await saveSetup(all)
    await weightRow('same', '2026-12-01', 70.5)
    await createPeriodicAnswersRepository(db).deleteAnswer('same', { updatedAt: at })
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await periodic()).toEqual([{ answer_type: 'close_people', answered_on: '2026-12-01', value: 3 }])
  })

  describe('the setup weight deleted by the person', () => {
    // What the app saves: the answers without the weight, and which weight it was.
    const deleteSetupWeight = () =>
      createOnboardingRepository(db).saveState(
        { currentStep: 'done', answers: JSON.stringify(answersOf({ ...all, weightKg: null })), completedAt: setupAt, updatedAt: at },
        { deletedSetupWeight: { weightKg: 70.5, deviceId: 'phone-a' } },
      )
    const weights = async () => (await periodic()).filter((row) => (row as { answer_type: string }).answer_type === 'weight')

    it('before the copy, with a newer weight in the account: only the newer one is left', async () => {
      await saveSetup(all)
      await weightRow('newer', '2026-12-10', 68)
      await deleteSetupWeight()
      await createSetupAnswersRepository(db).settleSetupAnswers(options())
      expect(await weights()).toEqual([{ answer_type: 'weight', answered_on: '2026-12-10', value: 68 }])
    })

    it('before the copy: it is never copied, and close people is', async () => {
      await saveSetup(all)
      await deleteSetupWeight()
      expect(await createSetupAnswersRepository(db).settleSetupAnswers(options())).toBe('copied')
      expect(await periodic()).toEqual([{ answer_type: 'close_people', answered_on: '2026-12-01', value: 3 }])
    })

    it('after the copy: its row is deleted for the account, and no other weight', async () => {
      await saveSetup(all)
      await weightRow('older', '2026-11-10', 70.5)
      await createSetupAnswersRepository(db).settleSetupAnswers(options())
      await db.run('DELETE FROM sync_outbox')
      await deleteSetupWeight()
      expect(await weights()).toEqual([{ answer_type: 'weight', answered_on: '2026-11-10', value: 70.5 }])
      expect(await outbox()).toEqual([{ table_name: 'periodic_answers', operation: 'update' }])
      expect(await createSetupAnswersRepository(db).settleSetupAnswers(options())).toBe('none')
      expect((await stored()).profile.weightKg).toBeNull()
    })

    it.each(['the copy first', 'the delete first'])('while the copy runs, %s: it is gone', async (first) => {
      await saveSetup(all)
      const copy = () => createSetupAnswersRepository(db).settleSetupAnswers(options())
      await Promise.all(first === 'the copy first' ? [copy(), deleteSetupWeight()] : [deleteSetupWeight(), copy()])
      expect(await weights()).toEqual([])
      expect((await stored()).profile.weightKg).toBeNull()
    })
  })

  it('does not copy "Not sure" for close people, but clears it', async () => {
    await saveSetup({ closePeople: 'notSure' })
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    expect(await periodic()).toEqual([])
    expect((await stored()).baseline.closePeople).toBeNull()
  })

  it('waits until setup is finished', async () => {
    await saveSetup(all, null)
    expect(await createSetupAnswersRepository(db).settleSetupAnswers(options())).toBe('none')
    expect(await isCopied()).toBe(false)
    expect(await stored()).toEqual(answersOf(all))
  })

  it('dates by the first check-in when the setup day cannot be read, and waits when there is none: never today', async () => {
    await saveSetup({ weightKg: 70 }, 'unknown')
    const repository = createSetupAnswersRepository(db)
    expect(await repository.settleSetupAnswers(options())).toBe('none')
    expect(await isCopied()).toBe(false)
    expect((await stored()).profile.weightKg).toBe(70)
    await db.run("INSERT INTO checkins (id, day, mood, updated_at) VALUES ('c', '2026-12-03', 4, ?)", [at])
    await repository.settleSetupAnswers(options())
    expect(await periodic()).toEqual([{ answer_type: 'weight', answered_on: '2026-12-03', value: 70 }])
  })

  it('leaves everything as it was when it stops halfway', async () => {
    await saveSetup(all)
    const failing = createSetupAnswersRepository(db, {
      onRecordChanged: async (_transaction, { table }) => {
        if (table === 'periodic_answers') throw new Error('stopped')
      },
    })
    await expect(failing.settleSetupAnswers(options())).rejects.toThrow('stopped')
    expect(await createSetupAnswersRepository(db).load()).toEqual({})
    expect(await outbox()).toEqual([])
    expect(await stored()).toEqual(answersOf(all))
    expect(await isCopied()).toBe(false)
    expect(await createSetupAnswersRepository(db).settleSetupAnswers(options())).toBe('copied')
  })

  it("never sends this phone's answer over one a newer app gave", async () => {
    await saveSetup({ alcohol: 'yes', mainFocus: 'sleep' })
    const repository = createSetupAnswersRepository(db)
    await repository.setUnknownAnswer('main_focus', true)
    await repository.settleSetupAnswers(options())
    expect(await repository.load()).toEqual({ alcohol: 'yes' })
  })

  it.each<[string, Held, number]>([
    ['a main focus', { ...all, mainFocus: 'balance' }, 3],
    ['a weight', { ...all, weightKg: 9000 }, 3],
    ['a weight saved as text', { ...all, weightKg: '70' as unknown as number }, 3],
  ])('leaves out %s the table refuses, and copies the rest', async (_name, held, copied) => {
    await saveSetup(held)
    expect(await createSetupAnswersRepository(db).settleSetupAnswers(options())).toBe('copied')
    expect(await outbox()).toHaveLength(copied)
    expect(await isCopied()).toBe(true)
  })

  it('the table takes every answer of the list', async () => {
    for (const question of setupQuestions) {
      for (const answer of setupAnswerValues[question]) await fromAccount(question, answer)
    }
    expect(await createSetupAnswersRepository(db).load()).toEqual({ alcohol: 'yes', main_focus: 'notSure', alcohol_days: 'notSure', alcohol_usual: 'notSure', alcohol_most: 'notSure' })
  })
})

describe('an answer changed on this phone', () => {
  const saveChoice = (choices: SetupChoiceChanges, held: Held = {}) =>
    createOnboardingRepository(db).saveState(
      { currentStep: 'done', answers: JSON.stringify(answersOf(held)), completedAt: setupAt, updatedAt: at },
      { setupChoices: { choices, newId: options().newId, deviceId: 'phone-a' } },
    )

  it('waits in the setup state before the copy, without a row', async () => {
    await saveChoice({ alcohol: 'yes' }, { alcohol: 'yes' })
    expect(await createSetupAnswersRepository(db).load()).toEqual({})
    expect(await countHeldSetupAnswers(db)).toBe(1)
  })

  it("changes the account's row when there is one, also before the copy", async () => {
    await fromAccount('alcohol', 'noOrRarely')
    await saveChoice({ alcohol: 'yes' }, { alcohol: 'yes' })
    expect(await countHeldSetupAnswers(db)).toBe(0)
    expect(await createSetupAnswersRepository(db).load()).toEqual({ alcohol: 'yes' })
    expect(await outbox()).toEqual([{ table_name: 'setup_answers', operation: 'update' }])
  })

  it('made before the copy wins over an answer only a newer app knows; the untouched one is never sent', async () => {
    const repository = createSetupAnswersRepository(db)
    await saveSetup({ alcohol: 'yes', mainFocus: 'sleep' })
    await repository.setUnknownAnswer('main_focus', true)
    await repository.setUnknownAnswer('alcohol', true)
    await saveChoice({ main_focus: 'stress' }, { alcohol: 'yes', mainFocus: 'stress' })
    await repository.settleSetupAnswers(options())
    expect(await repository.load()).toEqual({ main_focus: 'stress' })
    expect(await outbox()).toEqual([{ table_name: 'setup_answers', operation: 'insert' }])
  })

  it("before the copy, a held answer the account's row has too leaves the setup state; another one stays", async () => {
    await fromAccount('alcohol', 'yes')
    await fromAccount('main_focus', 'sleep')
    await fromAccount('alcohol_days', '6')
    await fromAccount('alcohol_usual', '2')
    await saveChoice({}, { alcohol: 'yes', mainFocus: 'stress', weightKg: 70.5, closePeople: '3-5', drinking: { days: '6', usual: '3', most: '4to5' } })
    expect(await stored()).toMatchObject({
      alcohol: null,
      mainFocus: 'stress',
      profile: { weightKg: 70.5 },
      baseline: { closePeople: '3-5' },
      drinking: { days: null, usual: '3', most: '4to5' },
    })
    expect(await outbox()).toEqual([])
  })

  it('makes a row after the copy, and queues nothing when the answer is the same', async () => {
    await saveSetup({})
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    await saveChoice({ main_focus: 'stress' }, { mainFocus: 'stress' })
    await saveChoice({ main_focus: 'stress' }, { mainFocus: 'stress' })
    expect(await outbox()).toEqual([{ table_name: 'setup_answers', operation: 'insert' }])
    expect((await stored()).mainFocus).toBeNull()
  })
})

describe('export and deletion', () => {
  it('exports both tables; the health erase deletes the answers and keeps the review day', async () => {
    await saveSetup(all)
    await createSetupAnswersRepository(db).settleSetupAnswers(options())
    await db.run("INSERT INTO review_days (id, from_day, day, updated_at) VALUES ('r', '2026-12-20', 'mon', ?)", [at])
    const tables = await exportLocalData(db)
    expect(tables.setup_answers).toHaveLength(2)
    expect(tables.review_days).toHaveLength(1)
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await db.getAll('SELECT * FROM setup_answers')).toEqual([])
    expect(await db.getAll('SELECT day FROM review_days')).toEqual([{ day: 'mon' }])
    expect(await isCopied()).toBe(true)
  })
})

const three: Drinking = { days: '3', usual: '2', most: '4to5' }
const threeRows = { alcohol_days: '3', alcohol_usual: '2', alcohol_most: '4to5' }
const threeFromAccount = async () => {
  for (const [question, answer] of Object.entries(threeRows)) await fromAccount(question as SetupQuestionId, answer)
}
const deletedQuestions = async () =>
  (await db.getAll<{ question: string }>('SELECT question FROM setup_answers WHERE deleted = 1 AND answer IS NULL ORDER BY rowid')).map(({ question }) => question)

describe('migration 26: the three alcohol questions', () => {
  const olderDatabase = async () => {
    const older = await openMemoryDatabase()
    await runMigrations(older, migrations.filter(({ version }) => version < 26))
    const insert = 'INSERT INTO setup_answers (id, question, answer, updated_at, deleted, device_id) VALUES (?, ?, ?, ?, ?, ?)'
    await older.run(insert, ['a', 'alcohol', 'yes', 't1', 0, 'phone-a'])
    await older.run(insert, ['m', 'main_focus', 'sleep', 't2', 0, null])
    await older.run(insert, ['gone', 'alcohol', 'noOrRarely', 't0', 1, 'phone-b'])
    await older.run("INSERT INTO review_days (id, from_day, day, updated_at) VALUES ('r', '2026-12-20', 'mon', 't3')")
    await older.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES ('setup_answers', 'a', 'insert', '{\"id\":\"a\"}', 1)")
    return older
  }
  const upgrade = async (older: SqlDatabase) =>
    expect(await runMigrations(older, migrations)).toMatchObject({ fromVersion: 25, applied: ['setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })

  it('keeps every row and what waits to be sent, and takes the three questions', async () => {
    const older = await olderDatabase()
    const rows = () => older.getAll('SELECT * FROM setup_answers ORDER BY id')
    const outboxRows = () => older.getAll('SELECT table_name, record_id, operation, record, sequence, rejections, parked, original_stamp FROM sync_outbox')
    const [before, waiting] = [await rows(), await outboxRows()]
    expect(before).toHaveLength(3)
    await upgrade(older)
    expect(await rows()).toEqual(before)
    expect(await outboxRows()).toEqual(waiting)
    await older.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('d', 'alcohol_days', 'lessThan1', 't4')")
    await expect(older.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('d2', 'alcohol_days', '2', 't4')")).rejects.toThrow(/UNIQUE/)
    await expect(older.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('u', 'alcohol_usual', 'none', 't4')")).rejects.toThrow(/CHECK/)
    await expect(older.run("INSERT INTO setup_answers (id, question, answer, updated_at) VALUES ('x', 'why', 'yes', 't4')")).rejects.toThrow(/CHECK/)
  })

  it("makes the triggers of setup_answers again, and leaves the review days' alone", async () => {
    const older = await olderDatabase()
    const triggers = () => older.getAll<{ name: string }>("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('setup_answers', 'review_days') ORDER BY name")
    const before = await triggers()
    expect(before).toHaveLength(4)
    await upgrade(older)
    expect(await triggers()).toEqual(before)
    await older.run("UPDATE setup_answers SET deleted = 1 WHERE id = 'm'")
    await older.run("INSERT INTO setup_answers (id, question, answer, updated_at, deleted) VALUES ('new', 'alcohol_most', 'none', 't4', 1)")
    expect(await older.getAll("SELECT answer FROM setup_answers WHERE id IN ('m', 'new')")).toEqual([{ answer: null }, { answer: null }])
  })

  it.each([
    ['before the first pull', [], false],
    ['between two pulls', [['cursor.setup_answers', 'c']], true],
    ['in the middle of a full pull', [['cursor.setup_answers', 'c'], ['fullPull.setup_answers', '["a"]']], true],
    ['at the start of a full pull', [['fullPull.setup_answers', '[]']], true],
  ])('%s: the setup answers alone are downloaded again, as a full pull from its start', async (_name, state, isMarked) => {
    const older = await olderDatabase()
    for (const [key, value] of [...state, ['cursor.review_days', 'r'], ['fullPull.review_days', '[]']]) await older.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [key ?? '', value ?? ''])
    await upgrade(older)
    expect(await older.getAll("SELECT key, value FROM sync_state WHERE key LIKE 'cursor.%' OR key LIKE 'fullPull.%' ORDER BY key")).toEqual([
      { key: 'cursor.review_days', value: 'r' },
      { key: 'fullPull.review_days', value: '[]' },
      ...(isMarked ? [{ key: 'fullPull.setup_answers', value: '[]' }] : []),
    ])
  })
})

describe('the three alcohol questions', () => {
  const repository = () => createSetupAnswersRepository(db)
  const saveChoice = (choices: SetupChoiceChanges, held: Held = {}, completedAt: string | null = setupAt) =>
    createOnboardingRepository(db).saveState(
      { currentStep: 'done', answers: JSON.stringify(answersOf(held)), completedAt, updatedAt: at },
      { setupChoices: { choices, newId: options().newId, deviceId: 'phone-a' } },
    )

  describe('the one-time copy', () => {
    it('takes them along, counts them for the sign-out check before it, and empties them', async () => {
      await saveSetup({ alcohol: 'yes', drinking: three })
      expect(await countHeldSetupAnswers(db)).toBe(4)
      expect(await repository().isCopied()).toBe(false)
      expect(await repository().settleSetupAnswers(options())).toBe('copied')
      expect(await repository().isCopied()).toBe(true)
      expect(await repository().load()).toEqual({ alcohol: 'yes', ...threeRows })
      expect(await outbox()).toHaveLength(4)
      expect((await stored()).drinking).toEqual(noDrinking)
      expect(await countHeldSetupAnswers(db)).toBe(0)
    })

    it('leaves a question without an answer without a row', async () => {
      await saveSetup({ alcohol: 'yes', drinking: { ...three, usual: null } })
      await repository().settleSetupAnswers(options())
      expect(await repository().load()).toEqual({ alcohol: 'yes', alcohol_days: '3', alcohol_most: '4to5' })
    })

    it('leaves them out, and empties them, when the account says "No or rarely"', async () => {
      await saveSetup({ alcohol: 'yes', drinking: three })
      await fromAccount('alcohol', 'noOrRarely')
      expect(await countHeldSetupAnswers(db)).toBe(0)
      await repository().settleSetupAnswers(options())
      expect(await repository().load()).toEqual({ alcohol: 'noOrRarely' })
      expect(await outbox()).toEqual([])
      expect((await stored()).drinking).toEqual(noDrinking)
    })

    it("keeps the account's answers and sends none over one a newer app gave", async () => {
      await saveSetup({ alcohol: 'yes', drinking: three })
      await fromAccount('alcohol', 'yes')
      await fromAccount('alcohol_days', '6')
      await repository().setUnknownAnswer('alcohol_usual', true)
      await repository().settleSetupAnswers(options())
      expect(await repository().load()).toEqual({ alcohol: 'yes', alcohol_days: '6', alcohol_most: '4to5' })
      expect(await outbox()).toEqual([{ table_name: 'setup_answers', operation: 'insert' }])
    })

    it('after it, a save from an old screen leaves nothing in the setup state', async () => {
      await saveSetup({})
      await repository().settleSetupAnswers(options())
      await saveChoice({ alcohol_days: '3' }, { alcohol: 'yes', drinking: three })
      expect((await stored()).drinking).toEqual(noDrinking)
      expect(await repository().load()).toEqual({ alcohol_days: '3' })
    })
  })

  describe('deleting', () => {
    it('"No or rarely" deletes the three in the same save, and the deletes wait to be sent', async () => {
      await fromAccount('alcohol', 'yes')
      await threeFromAccount()
      await saveChoice({ alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
      expect(await repository().load()).toEqual({ alcohol: 'noOrRarely' })
      expect(await deletedQuestions()).toEqual(Object.keys(threeRows))
      const entries = await createSyncOutboxRepository(db).peek(10)
      expect(entries.map(({ record }) => record)).toEqual([
        expect.objectContaining({ question: 'alcohol', answer: 'noOrRarely', deleted: false }),
        ...Object.keys(threeRows).map((question) => expect.objectContaining({ question, answer: null, deleted: true, deviceId: 'phone-a' })),
      ])
    })

    it.each<[string, () => Promise<unknown>]>([
      ['the row already says so', () => fromAccount('alcohol', 'noOrRarely')],
      ['there is no alcohol row', async () => undefined],
    ])('also when %s', async (_name, prepare) => {
      await prepare()
      await threeFromAccount()
      await saveChoice({ alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
      expect(await deletedQuestions()).toEqual(Object.keys(threeRows))
    })

    it('"No or rarely" wins over an answer in the same save', async () => {
      await threeFromAccount()
      await saveChoice({ alcohol: 'noOrRarely', alcohol_days: '5' }, { alcohol: 'noOrRarely' })
      expect(await deletedQuestions()).toEqual(Object.keys(threeRows))
    })

    it('is all or nothing with the save', async () => {
      await fromAccount('alcohol', 'yes')
      await threeFromAccount()
      const failing = createOnboardingRepository(db, {
        onRecordChanged: async (_transaction, { record }) => {
          if ((record as { question?: string }).question === 'alcohol_most') throw new Error('stopped')
        },
      })
      const save = failing.saveState(
        { currentStep: 'done', answers: JSON.stringify(answersOf({ alcohol: 'noOrRarely' })), completedAt: setupAt, updatedAt: at },
        { setupChoices: { choices: { alcohol: 'noOrRarely' }, newId: options().newId } },
      )
      await expect(save).rejects.toThrow('stopped')
      expect(await repository().load()).toEqual({ alcohol: 'yes', ...threeRows })
      expect(await outbox()).toEqual([])
    })

    it('"Clear" deletes only that answer, and a new one gets a new row after the copy', async () => {
      await saveSetup({ alcohol: 'yes', drinking: three })
      await repository().settleSetupAnswers(options())
      await saveChoice({ alcohol_usual: null })
      expect(await repository().load()).toEqual({ alcohol: 'yes', alcohol_days: '3', alcohol_most: '4to5' })
      await saveChoice({ alcohol_usual: '6plus' })
      expect(await repository().load()).toMatchObject({ alcohol_usual: '6plus' })
      expect(await deletedQuestions()).toEqual(['alcohol_usual'])
    })

    it('"Yes" and the main focus delete nothing', async () => {
      await threeFromAccount()
      await saveChoice({ alcohol: 'yes', main_focus: 'sleep' }, { alcohol: 'yes', mainFocus: 'sleep' })
      expect(await repository().load()).toMatchObject(threeRows)
      expect(await deletedQuestions()).toEqual([])
    })
  })

  describe('the clean-up after a complete pull', () => {
    const cleanUp = () => repository().deleteUncountedDrinking(options())

    it.each<[string, () => Promise<unknown>]>([
      ['"No or rarely"', () => fromAccount('alcohol', 'noOrRarely')],
      ['no alcohol answer', async () => undefined],
    ])('deletes what is left with %s, once, and queues it', async (_name, prepare) => {
      await prepare()
      await threeFromAccount()
      expect(await repository().hasUncountedDrinking()).toBe(true)
      expect(await cleanUp()).toBe(true)
      expect(await deletedQuestions()).toEqual(Object.keys(threeRows))
      expect(await outbox()).toEqual(Object.keys(threeRows).map(() => ({ table_name: 'setup_answers', operation: 'update' })))
      expect(await repository().hasUncountedDrinking()).toBe(false)
      expect(await cleanUp()).toBe(false)
    })

    it.each<[string, () => Promise<unknown>]>([
      ['the account says "Yes"', () => fromAccount('alcohol', 'yes')],
      ['the account has an alcohol answer only a newer app knows', () => repository().setUnknownAnswer('alcohol', true)],
      ['a "Yes" still waits in an unfinished setup', () => saveSetup({ alcohol: 'yes' }, null)],
      [
        'that "Yes" is newer than the "No or rarely" the pull brought',
        async () => {
          await saveSetup({ alcohol: 'yes' }, null)
          await fromAccount('alcohol', 'noOrRarely')
        },
      ],
    ])('deletes nothing while %s', async (_name, prepare) => {
      await prepare()
      await threeFromAccount()
      expect(await repository().hasUncountedDrinking()).toBe(false)
      expect(await cleanUp()).toBe(false)
      expect(await repository().load()).toMatchObject(threeRows)
      expect(await outbox()).toEqual([])
    })
  })

  it('the health erase deletes the rows and the marks of answers a newer app gave', async () => {
    await threeFromAccount()
    for (const question of setupQuestions) await repository().setUnknownAnswer(question, true)
    await eraseHealthData(db, { at, serverErasePending: false })
    expect(await db.getAll('SELECT * FROM setup_answers')).toEqual([])
    for (const question of setupQuestions) expect(await db.getFirst('SELECT 1 FROM sync_state WHERE key = ?', [setupAnswerUnknownKey(question)])).toBeNull()
  })
})
