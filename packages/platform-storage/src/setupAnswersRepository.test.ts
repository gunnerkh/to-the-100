import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData } from './healthErase'
import { createOnboardingRepository } from './onboardingRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { setupAnswersCopiedKey, setupAnswerValues, setupQuestions } from './setupAnswersKeys'
import { countHeldSetupAnswers, createSetupAnswersRepository } from './setupAnswersRepository'
import type { SqlDatabase } from './types'

// RF-210 part A on the phone (docs/architecture/rf210-answers-sync.md section 3): the one-time copy of the setup answers.

let db: SqlDatabase
let ids = 0

const at = '2026-12-26T09:00:00.000Z'
const setupAt = '2026-12-01T09:00:00.000Z'
const options = () => ({ updatedAt: at, newId: () => `new-${(ids += 1)}`, deviceId: 'phone-a' })

type Held = { alcohol?: string | null; mainFocus?: string | null; weightKg?: number | null; closePeople?: string | null }

const answersOf = ({ alcohol = null, mainFocus = null, weightKg = null, closePeople = null }: Held) => ({
  alcohol,
  mainFocus,
  reasons: ['travel'],
  profile: { heightCm: 165, weightKg },
  baseline: { vegDays: '3-5', closePeople },
})

const saveSetup = (held: Held, completedAt: string | null = setupAt) =>
  createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(answersOf(held)), completedAt, updatedAt: at })

const all: Held = { alcohol: 'yes', mainFocus: 'sleep', weightKg: 70.5, closePeople: '3-5' }

const stored = async () =>
  JSON.parse((await db.getFirst<{ answers: string }>('SELECT answers FROM onboarding_state'))?.answers ?? '{}') as ReturnType<typeof answersOf>
const periodic = () => db.getAll('SELECT answer_type, answered_on, value FROM periodic_answers WHERE deleted = 0 ORDER BY answer_type, answered_on')
const outbox = () => db.getAll<{ table_name: string; operation: string }>('SELECT table_name, operation FROM sync_outbox ORDER BY sequence')
const isCopied = async () => (await db.getFirst('SELECT 1 FROM sync_state WHERE key = ?', [setupAnswersCopiedKey])) !== null
const fromAccount = (question: 'alcohol' | 'main_focus', answer: string) =>
  createSetupAnswersRepository(db).putSyncRecords([{ id: `server-${question}`, updatedAt: at, deleted: false, deviceId: 'phone-b', question, answer }])
const weightRow = (id: string, day: string, value: number) =>
  db.run("INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES (?, 'weight', ?, ?, ?)", [id, day, value, at])

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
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
    expect(await createSetupAnswersRepository(db).load()).toEqual({ alcohol: 'yes', main_focus: 'notSure' })
  })
})

describe('an answer changed on this phone', () => {
  const saveChoice = (choices: { alcohol?: string; main_focus?: string }, held: Held = {}) =>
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
