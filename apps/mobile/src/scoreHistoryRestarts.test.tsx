import { screen } from '@testing-library/react-native'
import {
  areasOn,
  beforeWeight,
  closeApp,
  createAccount,
  daysWithBody,
  deleteWhileOtherPhoneRewrites,
  expectSettled,
  goneFromHealthApp,
  goTo,
  inBothOrders,
  openAndSync,
  openApp,
  pastScoresOn,
  replaceOlderWeight,
  reviewDay,
  scoresOn,
  seed,
  setupDay,
  today,
  typeAnswer,
  typedWeightDeleted,
  weighed,
  withoutBody,
  yesterday,
  type CloseBefore,
  type Phone,
} from './scoreHistoryTestHarness'

// The score history on two phones of one account: rows that go, an app that closes too early, and nothing deleted (RF-223,
// RF-236; scoring spec 8.1). Deleted and replaced weights and waists are in scoreHistoryTwoPhones.test.tsx.

jest.mock('expo-secure-store', () => ({}))
// Each story opens the app about twenty times.
jest.setTimeout(60_000)

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(async () => {
  await closeApp()
  jest.restoreAllMocks()
})

// Home without a score, and the week without one in Progress.
const expectNoScoreShown = async (phone: Phone, weekScore: number) => {
  await openApp(phone, { screens: { home: true, progress: true } })
  expect(screen.getByTestId('home.score.state.building')).toBeOnTheScreen()
  expect(screen.queryByText(String(weekScore))).toBeNull()
}

describe('a day that has too few areas after a deletion', () => {
  it.each(inBothOrders([typedWeightDeleted, goneFromHealthApp]))('%s: its score goes on both phones and stays away; %s uploads first', async (_name, first, measure, deleteOn) => {
    const { a, b, server, before } = await seed({ measure, hasPurpose: false })
    const weekScore = before[reviewDay]!.score
    await openApp(b, { screens: { progress: true } })
    expect(screen.getByText(String(weekScore))).toBeOnTheScreen()

    await deleteWhileOtherPhoneRewrites(a, b, deleteOn, first)
    expect(await expectSettled(a, b, server)).toEqual({})
    for (const phone of [a, b]) await expectNoScoreShown(phone, weekScore)
  })
})

describe('the app closes too early', () => {
  const writesScore = (sql: string) => /^\s*(INSERT INTO|UPDATE) score_snapshots/.test(sql)
  /** Closes the app before the first score is written after a row of `table` was deleted. */
  const afterDeleteIn = (table: string): CloseBefore => {
    let isDeleted = false
    return (sql) => {
      isDeleted ||= sql.includes(`UPDATE ${table} SET deleted = 1`)
      return isDeleted && writesScore(sql)
    }
  }

  // Test 16.
  it('between a weight gone from the health app and the scores: the next start follows it, on both phones', async () => {
    const { a, b, server, before } = await seed({ measure: 'healthAppWeight' })
    a.healthApp.weights = [{ day: today, kg: 70 }]
    const app = await openApp(a, { closeBefore: afterDeleteIn('health_daily') })
    expect(app.isClosed()).toBe(true)
    expect(await pastScoresOn(a)).toEqual(before)

    await openApp(a)
    for (const day of daysWithBody) expect(await areasOn(a, day)).not.toContain('body')
    expect(await areasOn(a, today)).toContain('body')
    const after = await expectSettled(a, b, server)
    expect(Object.keys(after)).toEqual([setupDay, beforeWeight, reviewDay, yesterday, today])
    for (const day of daysWithBody) expect(after[day]!.pillarFractions).toEqual(withoutBody(before[day]!))
  })

  // Test 17: the older weight's number is gone, and its day still says "replaced".
  it('between deleting a typed weight and the scores, with an older weight that was replaced', async () => {
    const { a, b, server, before } = await seed({ measure: 'typedWeight', phoneA: { isConnected: true, healthApp: { weights: [{ day: '2026-11-25', kg: 80 }] } } })
    a.healthApp.weights = [...a.healthApp.weights, { day: today, kg: 70 }]
    await openAndSync(a)
    await replaceOlderWeight(a)
    expect(server.liveWeights()).toEqual([today])
    expect(await pastScoresOn(a)).toEqual(before)

    const app = await openApp(a, { closeBefore: afterDeleteIn('periodic_answers') })
    await app.deleteTyped('weight', weighed)
    expect(app.isClosed()).toBe(true)
    expect(await pastScoresOn(a)).toEqual(before)

    await openApp(a)
    for (const day of daysWithBody) expect(await areasOn(a, day)).not.toContain('body')
    const after = await expectSettled(a, b, server)
    for (const day of daysWithBody) expect(after[day]!.pillarFractions).toEqual(withoutBody(before[day]!))
  })

  it("the other phone closes between the pulled deletion and the scores: its next start follows it", async () => {
    const { a, b, server, before } = await seed({ measure: 'typedWeight' })
    await (await typedWeightDeleted[2](a)).sync()
    let isPulled = false
    const app = await openApp(b, {
      closeBefore: (sql, params) => {
        isPulled ||= params.includes('scoreSnapshots.changes') && sql.startsWith('INSERT INTO sync_state')
        return isPulled && writesScore(sql)
      },
    })
    await expect(app.sync()).rejects.toThrow()
    expect(app.isClosed()).toBe(true)
    expect(await pastScoresOn(b)).toEqual(before)
    const after = await expectSettled(a, b, server)
    for (const day of daysWithBody) expect(after[day]!.pillarFractions).toEqual(withoutBody(before[day]!))
  })

  // Only the deletion lets this phone remove a row the other phone wrote, so it must still be known at the next start.
  it("between the past days and today's row: today's row, written by the other phone, still goes", async () => {
    const { a, b, server } = await seed({ measure: 'typedWeight', hasPurpose: false })
    const other = await openApp(b)
    await other.answer(today, { mood: 5 })
    await other.sync()
    await openAndSync(a)
    const writerOf = async (phone: Phone) => (await phone.db.getFirst<{ device_id: string }>('SELECT device_id FROM score_snapshots WHERE day = ? AND deleted = 0', [today]))?.device_id
    const phoneIdOf = async (phone: Phone) => (await phone.db.getFirst<{ value: string }>("SELECT value FROM sync_state WHERE key = 'deviceId'"))?.value
    expect(await writerOf(a)).toBe(await phoneIdOf(b))

    let removed = 0
    const app = await openApp(a, {
      closeBefore: (sql, params) => {
        if (sql.includes('UPDATE score_snapshots SET deleted = 1')) removed += 1
        return removed > daysWithBody.length || (removed === daysWithBody.length && sql.includes('score_snapshots') && params.includes(today))
      },
    })
    await app.deleteTyped('weight', weighed)
    expect(app.isClosed()).toBe(true)
    expect(Object.keys(await scoresOn(a))).toEqual([today])

    await openApp(a)
    expect(await scoresOn(a)).toEqual({})
    expect(await expectSettled(a, b, server)).toEqual({})
  })
})

describe('nothing was deleted', () => {
  it("a new phone's first full download changes no past score", async () => {
    goTo(setupDay)
    const { server, addPhone } = createAccount()
    const a = await addPhone('phone A', { isConnected: true, healthApp: { steps: 9000, sleeps: true } })
    await typeAnswer(a, 'purpose', setupDay, 8)
    a.healthApp.weights = [{ day: setupDay, kg: 95 }]
    for (const day of [setupDay, reviewDay, yesterday, today]) {
      goTo(day)
      // Replaced today: the new phone gets no number for the weight the past days used.
      if (day === today) a.healthApp.weights = [...a.healthApp.weights, { day: today, kg: 70 }]
      await openAndSync(a)
    }
    await closeApp()
    await replaceOlderWeight(a)
    const before = await pastScoresOn(a)
    expect(Object.keys(before)).toEqual([setupDay, reviewDay, yesterday])
    expect(before[yesterday]).toMatchObject({ measuredCount: 9 })
    expect(server.liveWeights()).toEqual([today])

    const c = await addPhone('phone C')
    const app = await openApp(c)
    expect(await pastScoresOn(c)).toEqual({})
    await app.sync()
    expect(await pastScoresOn(c)).toEqual(before)
    await openAndSync(c)
    expect(await pastScoresOn(c)).toEqual(before)
    await openAndSync(a)
    expect(await pastScoresOn(a)).toEqual(before)
  })

  it.each([
    ['has no health app connected', {}],
    ['is connected, and its health app has nothing', { isConnected: true }],
  ])("Health on phone A only: phone B %s and lowers none of A's past scores", async (_name, phoneB) => {
    const { a, b, before } = await seed({ measure: 'typedWeight', phoneA: { isConnected: true, healthApp: { steps: 9000, sleeps: true } }, phoneB })
    expect(before[yesterday]!.pillarFractions).toMatchObject({ activity: expect.any(Number), sleep: expect.any(Number) })
    for (const phone of [b, b, a, b, a]) {
      await openAndSync(phone)
      expect(await pastScoresOn(phone)).toEqual(before)
    }
    // A late answer on B changes its own area only.
    const app = await openApp(b)
    await app.answer(yesterday, { mood: 5 })
    await app.sync()
    await openAndSync(a)
    const after = await pastScoresOn(a)
    expect(after[yesterday]!.score).toBeGreaterThanOrEqual(before[yesterday]!.score)
    expect(after[yesterday]!.pillarFractions).toEqual({ ...before[yesterday]!.pillarFractions, mood: after[yesterday]!.pillarFractions.mood })
    expect({ ...after, [yesterday]: undefined }).toEqual({ ...before, [yesterday]: undefined })
  })
})
