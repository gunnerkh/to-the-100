import {
  beforeWeight,
  closeApp,
  deleteWhileOtherPhoneRewrites,
  expectOnlyBodyGone,
  expectSettled,
  healthAppDeletions,
  inBothOrders,
  openAndSync,
  openApp,
  orders,
  pastScoresOn,
  replaceOlderWeight,
  reviewDay,
  seed,
  setupDay,
  today,
  typedWeightDeleted,
  waistDeleted,
  weighed,
  yesterday,
} from './scoreHistoryTestHarness'

// The score history on two phones of one account: a deleted or replaced weight or waist (RF-223, RF-236; scoring spec 8.1).
// What one phone does alone is in scoreHistory.test.tsx; removed rows, an app that closes too early and a new phone are in
// scoreHistoryRestarts.test.tsx.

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

describe('a deleted weight or waist leaves the past scores of both phones', () => {
  // Tests 16 and 18.
  it.each(inBothOrders(healthAppDeletions))('%s; %s uploads first', async (_name, first, measure, deleteOn) => {
    const { a, b, server, before } = await seed({ measure })
    await deleteWhileOtherPhoneRewrites(a, b, deleteOn, first)
    const after = await expectSettled(a, b, server)
    // No day without a score got one, and the day before the weight is as it was.
    expect(Object.keys(after)).toEqual([setupDay, beforeWeight, reviewDay, yesterday, today])
    expect(after[beforeWeight]).toEqual(before[beforeWeight])
    expectOnlyBodyGone(before, after)
  })

  // A changed height alone keeps Body on the past days, so here only the deletion takes it away. It uploads first: the other
  // phone then sends its rows with Body over the good ones, and has to follow the deletion itself.
  it.each([typedWeightDeleted, waistDeleted])('%s, and the other phone changed the height today: the deletion wins', async (_name, measure, deleteOn) => {
    const { a, b, server, before } = await seed({ measure })
    const other = await openApp(b)
    await other.setHeight(170)
    expect(await pastScoresOn(b)).toEqual(before)
    await deleteWhileOtherPhoneRewrites(a, b, deleteOn, orders[0])
    const after = await expectSettled(a, b, server)
    expectOnlyBodyGone(before, after)
  })
})

describe('a weight is only replaced by a newer one', () => {
  // Test 19.
  it('both phones keep Body on the past days, also when B works a day out again', async () => {
    const { a, b, server, before } = await seed({ measure: 'healthAppWeight' })
    a.healthApp.weights = [...a.healthApp.weights, { day: today, kg: 70 }]
    await openAndSync(a)
    await replaceOlderWeight(a)
    expect(server.liveWeights()).toEqual([today])
    const other = await openAndSync(b)
    await other.answer(yesterday, { mood: 5 })
    await other.sync()
    const after = await expectSettled(a, b, server)
    expect(after[beforeWeight]).toEqual(before[beforeWeight])
    expect(after[reviewDay]).toEqual(before[reviewDay])
    expect(after[yesterday]!.pillarFractions).toEqual({ ...before[yesterday]!.pillarFractions, mood: after[yesterday]!.pillarFractions.mood })
    expect(after[today]!.pillarFractions.body).not.toBe(before[yesterday]!.pillarFractions.body)
  })
})

describe('a weight that went by itself, and then "Delete" in our app', () => {
  // Test 21.
  it.each(orders)('it never comes back, though both health apps have it again; %s uploads first', async (first) => {
    const { a, b, server } = await seed({ measure: 'healthAppWeight', phoneB: { isConnected: true, healthApp: { weights: [{ day: weighed, kg: 95 }] } } })
    a.healthApp.weights = []
    const app = await openApp(a)
    expect(await app.deleteFromHealthApp(weighed)).toBe(true)
    a.healthApp.weights = [{ day: weighed, kg: 95 }]
    for (const phone of first === orders[0] ? [a, b] : [b, a]) await openAndSync(phone)
    const after = await expectSettled(a, b, server)
    expect(server.liveWeights()).toEqual([])
    expect(Object.keys(after)).toEqual([setupDay, beforeWeight, reviewDay, yesterday, today])
    for (const { pillarFractions } of Object.values(after)) expect(pillarFractions).not.toHaveProperty('body')
  })
})
