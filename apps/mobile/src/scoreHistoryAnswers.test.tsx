import { readScoreChanges } from '@tothe100/platform-storage'
import { closeApp, expectSettled, goTo, openApp, pastScoresOn, reviewDay, seed, today, yesterday, type CloseBefore, type OpenApp, type Phone } from './scoreHistoryTestHarness'

// An answer for a past day, and the app closes before that day's score was written (RF-243; scoring spec 8.1). The same story
// without closing gives the right values.

jest.mock('expo-secure-store', () => ({}))
// Each story opens the app about twenty times.
jest.setTimeout(90_000)

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(async () => {
  await closeApp()
  jest.restoreAllMocks()
})

const changesOn = async ({ db }: Phone) => (await readScoreChanges(db)).map(({ kind, day }) => `${kind} ${day}`)
const isScoreWrite = (sql: string) => /^\s*(INSERT INTO|UPDATE) score_snapshots/.test(sql)
/** Closes the app before the first score is written after `table` got an answer. */
const afterAnswerIn = (table: string): CloseBefore => {
  let isSaved = false
  return (sql) => {
    isSaved ||= sql.startsWith(`UPDATE ${table} SET`) || sql.startsWith(`INSERT INTO ${table} `)
    return isSaved && isScoreWrite(sql)
  }
}

const foodChanged = (app: OpenApp) => app.answer(reviewDay, { goodGroups: [] })
const reviewFiled = (app: OpenApp) => app.run(() => app.weekly().answerWeek('2026-11-23', { socialDays: 0 }))
const purposeChanged = (app: OpenApp) => app.run(() => app.weekly().savePeriodic({ answerType: 'purpose', answeredOn: reviewDay, value: 2, itemAnswers: [2, 2] }))

const twoPhones = async () => {
  const phones = await seed({ measure: 'typedWeight' })
  // Family and friends needs two answered weeks.
  const app = await openApp(phones.a)
  await app.run(() => app.weekly().answerWeek('2026-11-16', { socialDays: 0 }))
  await closeApp()
  return { ...phones, before: await pastScoresOn(phones.a) }
}

describe('the app closes between an answer for a past day and the scores', () => {
  it.each([
    ['a late food answer', 'checkins', foodChanged, [reviewDay, yesterday]],
    ['a late review', 'weekly_answers', reviewFiled, [reviewDay, yesterday]],
    ['another Purpose on the review day', 'periodic_answers', purposeChanged, [reviewDay, yesterday]],
  ])('%s: the next start follows it, once and with the right values', async (_name, table, give, changedDays) => {
    const open = await twoPhones()
    await give(await openApp(open.a))
    // Followed while the app was open: nothing waits for the next start, which scores only yesterday again.
    expect(await changesOn(open.a)).toEqual([])
    await openApp(open.a)
    const right = await pastScoresOn(open.a)
    for (const day of Object.keys(right)) expect(JSON.stringify(right[day]) === JSON.stringify(open.before[day])).toBe(!changedDays.includes(day))

    const { a, b, server, before } = await twoPhones()
    const app = await openApp(a, { closeBefore: afterAnswerIn(table) })
    await give(app).catch(() => undefined)
    expect(app.isClosed()).toBe(true)
    expect(await pastScoresOn(a)).toEqual(before)
    expect(await changesOn(a)).toHaveLength(1)

    await openApp(a)
    expect(await pastScoresOn(a)).toEqual(right)
    expect(await changesOn(a)).toEqual([])
    // Once: the start after it writes no score.
    let writes = 0
    await openApp(a, { closeBefore: (sql) => {
      if (isScoreWrite(sql)) writes += 1
      return false
    } })
    expect(writes).toBe(0)
    const { [today]: _today, ...past } = await expectSettled(a, b, server)
    expect(past).toEqual(right)
  })

  it('opened three days later: the day still follows, and nothing is left on the list', async () => {
    const { a, before } = await twoPhones()
    const app = await openApp(a, { closeBefore: afterAnswerIn('checkins') })
    await foodChanged(app).catch(() => undefined)
    expect(app.isClosed()).toBe(true)
    goTo('2026-12-05')
    await openApp(a)
    expect((await pastScoresOn(a))[reviewDay]!.pillarFractions.food).toBeLessThan(before[reviewDay]!.pillarFractions.food!)
    expect(await changesOn(a)).toEqual([])
  })
})
