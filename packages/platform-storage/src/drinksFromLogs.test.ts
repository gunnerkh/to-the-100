import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { createFoodDayRepository } from './foodDayRepository'
import { createOnboardingRepository } from './onboardingRepository'
import { runMigrations } from './runMigrations'
import { readScoreChanges } from './scoreChanges'
import { setupAnswersCopiedKey } from './setupAnswersKeys'
import { createSetupAnswersRepository, type SetupChoiceChanges } from './setupAnswersRepository'
import type { CheckHealthAgreement } from './healthSave'
import type { SqlDatabase } from './types'

// RF-214 (scoring spec 6.8, step 1 ruling 5.10): alcohol logged before the alcohol question was answered.

let db: SqlDatabase
let ids = 0

const today = '2026-12-08'
const yesterday = '2026-12-07'
const sixDaysAgo = '2026-12-02'
const sevenDaysAgo = '2026-12-01'
const at = '2026-12-08T09:00:00.000Z'
const options = () => ({ updatedAt: at, newId: () => `new-${(ids += 1)}`, deviceId: 'phone-a' })

const log = (day: string, alcoholGrams: number) => createFoodDayRepository(db).addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams, source: 'photo' }, options())

const answer = (choices: SetupChoiceChanges, checkHealthAgreement?: CheckHealthAgreement) =>
  createOnboardingRepository(db, { checkHealthAgreement }).saveState(
    { currentStep: 'done', answers: '{}', completedAt: '2026-11-20T09:00:00.000Z', updatedAt: at },
    { setupChoices: { choices, newId: options().newId, deviceId: 'phone-a', drinksFromLogs: { today, drinksFor: (grams) => Math.round(grams / 10) } } },
  )

const drinks = () => db.getAll('SELECT day, drinks, drinks_from_log AS mark FROM checkins WHERE deleted = 0 ORDER BY day')
const savedAlcohol = async () => (await createSetupAnswersRepository(db).load()).alcohol

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  await db.run("INSERT INTO sync_state (key, value) VALUES (?, '1')", [setupAnswersCopiedKey])
})

describe.each(['yes', 'noOrRarely'])('the alcohol answer "%s"', (alcohol) => {
  it("fills in yesterday with the day's total and the mark, and queues it", async () => {
    await log(yesterday, 12)
    await log(yesterday, 13)
    await db.run('DELETE FROM sync_outbox')
    await answer({ alcohol })
    expect(await drinks()).toEqual([{ day: yesterday, drinks: 3, mark: 1 }])
    expect(await savedAlcohol()).toBe(alcohol)
    expect(await db.getAll('SELECT table_name FROM sync_outbox ORDER BY table_name')).toEqual([{ table_name: 'checkins' }, { table_name: 'setup_answers' }])
  })

  it('also before the one-time copy, while the answer waits without a row', async () => {
    await db.run('DELETE FROM sync_state WHERE key = ?', [setupAnswersCopiedKey])
    await log(yesterday, 12)
    await answer({ alcohol })
    expect(await savedAlcohol()).toBeUndefined()
    expect(await drinks()).toEqual([{ day: yesterday, drinks: 1, mark: 1 }])
  })

  it('today and the 6 days before it, not the 7th and not tomorrow', async () => {
    for (const day of [sevenDaysAgo, sixDaysAgo, today, '2026-12-09']) await log(day, 12)
    await answer({ alcohol })
    expect(await drinks()).toEqual([
      { day: sixDaysAgo, drinks: 1, mark: 1 },
      { day: today, drinks: 1, mark: 1 },
    ])
  })
})

it('a number that is there stays, 0 too, and a day without logged alcohol stays unanswered', async () => {
  const checkIns = createCheckInRepository(db)
  await checkIns.saveAnswers(yesterday, { drinks: 0 }, options())
  await checkIns.saveAnswers('2026-12-06', { mood: 4 }, options())
  await log(yesterday, 20)
  await log('2026-12-06', 0)
  await log('2026-12-05', 0)
  await answer({ alcohol: 'noOrRarely' })
  expect(await drinks()).toEqual([
    { day: '2026-12-06', drinks: null, mark: null },
    { day: yesterday, drinks: 0, mark: null },
  ])
})

it('a number that a log filled in before is not written again', async () => {
  await log(yesterday, 12)
  await answer({ alcohol: 'yes' })
  await db.run('DELETE FROM sync_outbox')
  await answer({ alcohol: 'noOrRarely' })
  expect(await drinks()).toEqual([{ day: yesterday, drinks: 1, mark: 1 }])
  expect(await db.getAll('SELECT table_name FROM sync_outbox')).toEqual([{ table_name: 'setup_answers' }])
})

it('fills in a day that has other answers, and leaves those', async () => {
  await createCheckInRepository(db).saveAnswers(yesterday, { mood: 4 }, options())
  await log(yesterday, 12)
  await answer({ alcohol: 'yes' })
  expect(await createCheckInRepository(db).loadDay(yesterday)).toMatchObject({ mood: 4, drinks: 1, drinksFromLog: true })
})

it('puts nothing on the list of past scores to follow', async () => {
  await log(yesterday, 12)
  await answer({ alcohol: 'noOrRarely' })
  expect(await drinks()).toHaveLength(1)
  expect(await readScoreChanges(db)).toEqual([])
})

it('another setup answer fills in nothing', async () => {
  await log(yesterday, 12)
  await answer({ main_focus: 'sleep' })
  await answer({ alcohol_days: null })
  expect(await drinks()).toEqual([])
})

it('an alcohol answer that arrives from another phone fills in nothing', async () => {
  await log(yesterday, 12)
  await createSetupAnswersRepository(db).putSyncRecords([{ id: 'b', updatedAt: at, deleted: false, deviceId: 'phone-b', question: 'alcohol', answer: 'noOrRarely' }])
  expect(await drinks()).toEqual([])
})

it('without a valid health agreement neither is stored', async () => {
  await log(yesterday, 12)
  await expect(answer({ alcohol: 'noOrRarely' }, async () => 'healthOff')).rejects.toMatchObject({ code: 'healthConsentRequired' })
  expect(await drinks()).toEqual([])
  expect(await savedAlcohol()).toBeUndefined()
})

it('a stop in the middle stores neither', async () => {
  await log(yesterday, 12)
  await db.run("CREATE TRIGGER stop_here BEFORE INSERT ON checkins BEGIN SELECT RAISE(ABORT, 'stopped'); END")
  await expect(answer({ alcohol: 'noOrRarely' })).rejects.toThrow()
  expect(await savedAlcohol()).toBeUndefined()
  await db.run('DROP TRIGGER stop_here')
  await answer({ alcohol: 'noOrRarely' })
  expect(await savedAlcohol()).toBe('noOrRarely')
  expect(await drinks()).toHaveLength(1)
})

describe('a log saved after a download', () => {
  const download = (number: number | null) =>
    createCheckInRepository(db).putSyncRecords([
      { id: 'server', updatedAt: at, deleted: false, deviceId: 'phone-b', day: yesterday, mood: null, moodTags: null, drinks: number, rested: null, goodGroups: null, limitAnswer: null, limitGroups: null, smokeFree: null, extras: null, doneAt: null },
    ])
  const saveFromLog = (answers: { drinks: number; mood?: number }) => createCheckInRepository(db).saveAnswers(yesterday, answers, { ...options(), isFromLog: true })

  it("the person's own number that it brought stays, and nothing is sent or scored again", async () => {
    await download(0)
    await saveFromLog({ drinks: 2 })
    expect(await drinks()).toEqual([{ day: yesterday, drinks: 0, mark: null }])
    expect(await db.getAll('SELECT 1 FROM sync_outbox')).toEqual([])
    expect(await readScoreChanges(db)).toEqual([])
  })

  it('another answer in the same save is stored', async () => {
    await download(0)
    await saveFromLog({ drinks: 2, mood: 4 })
    expect(await createCheckInRepository(db).loadDay(yesterday)).toMatchObject({ drinks: 0, mood: 4 })
  })

  it('an empty number is filled in, and a marked one is replaced', async () => {
    await download(null)
    await saveFromLog({ drinks: 2 })
    await saveFromLog({ drinks: 3 })
    expect(await drinks()).toEqual([{ day: yesterday, drinks: 3, mark: 1 }])
  })
})
