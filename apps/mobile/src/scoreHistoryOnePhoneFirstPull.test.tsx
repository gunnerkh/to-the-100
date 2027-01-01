import { act } from '@testing-library/react-native'
import { createPeriodicAnswersRepository, createSyncStateRepository, firstFullPullKey, syncedUserIdKey } from '@tothe100/platform-storage'
import { newTestId } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { useWeeklyReview, type WeeklyReviewContextValue } from './hooks'
import {
  areasOf,
  at,
  db,
  hold,
  latest,
  list,
  purposePulled,
  reviewDay,
  rowFromPhoneB,
  rowOf,
  setUp,
  setUpScoreHistoryTests,
  settle,
  start,
  today,
  yesterday,
  type App,
} from './scoreHistoryOnePhoneTestHarness'

// A new phone's first full download (scoring spec 8.1 "Two phones"): what it brings is what the account already had, so no
// past day is scored again for it.

setUpScoreHistoryTests()

const answered = '2026-11-20'
let weekly: WeeklyReviewContextValue | null = null
const WeeklyProbe = () => {
  weekly = useWeeklyReview()
  return null
}

// The first full pull of the account signed in on this phone: `end` sets the mark, then tells the listeners, as appSync does.
const firstPull = () => {
  const listeners = new Set<() => void>()
  let isDone = false
  return {
    stores: {
      hasFinishedFirstPull: async () => isDone,
      onFirstPullFinished: (listener: () => void) => {
        listeners.add(listener)
        return () => void listeners.delete(listener)
      },
    },
    signIn: () => {
      isDone = false
    },
    end: () => {
      isDone = true
      listeners.forEach((listener) => listener())
    },
  }
}
type Pull = ReturnType<typeof firstPull>

const pulledScores = async () => {
  for (const day of [reviewDay, addDays(today, -2)]) await rowFromPhoneB(day)
}
const heard = async (app: App) => {
  await act(async () => app.weeklyChanges.notify())
  await settle()
}
const ended = async (pull: Pull) => {
  await act(async () => pull.end())
  await settle()
}
const answerPurpose = async (day: string) => {
  await act(async () => void (await weekly!.savePeriodic({ answerType: 'purpose', answeredOn: day, value: 4, itemAnswers: [4, 4] })))
  await settle()
}
const mounted = (pull: Pull, prepare?: (app: App) => void) => start({ stores: pull.stores, screens: <WeeklyProbe />, prepare })

describe('the first full download marks no past day', () => {
  beforeEach(async () => {
    await setUp()
    await pulledScores()
  })

  it('the answers are read again before the download ends', async () => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    const app = await mounted(pull)
    await purposePulled(answered)
    await heard(app)
    await ended(pull)
    expect(await rowOf(reviewDay)).toEqual(before)
  })

  it('the answers are read again after the download ended', async () => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    const app = await mounted(pull)
    await purposePulled(answered)
    await ended(pull)
    await heard(app)
    expect(await rowOf(reviewDay)).toEqual(before)
  })

  it('the download ends while the answers are being read again', async () => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    const app = await mounted(pull)
    await purposePulled(answered)
    const { release, held } = hold(app.weekly.load)
    app.weekly.load = held
    await act(async () => app.weeklyChanges.notify())
    await ended(pull)
    expect(await rowOf(reviewDay)).toEqual(before)
    release()
    await settle()
    expect(await rowOf(reviewDay)).toEqual(before)
    // The answers themselves arrived.
    expect(await areasOf(today)).toContain('purpose')
  })

  it('yesterday waits for the answers the download brought', async () => {
    await rowFromPhoneB(yesterday)
    const before = await rowOf(yesterday)
    const pull = firstPull()
    const app = await mounted(pull)
    await purposePulled(answered, [3, 3])
    const { release, held } = hold(app.weekly.load)
    app.weekly.load = held
    await act(async () => app.weeklyChanges.notify())
    await ended(pull)
    // Scored now, it would lose Purpose: this phone hasn't read that answer yet.
    expect(await rowOf(yesterday)).toEqual(before)
    release()
    await settle()
    expect(await rowOf(yesterday)).not.toEqual(before)
    // The answer the download brought, not the full Purpose of the row from before.
    expect(before.pillarFractions.purpose).toBe(1)
    expect((await rowOf(yesterday)).pillarFractions.purpose).toBeCloseTo(2 / 3)
  })

  it('yesterday also waits when reading them again fails once, and is then scored with them', async () => {
    await rowFromPhoneB(yesterday)
    const before = await rowOf(yesterday)
    const pull = firstPull()
    const app = await mounted(pull)
    await purposePulled(answered, [3, 3])
    const load = app.weekly.load
    let failures = 0
    app.weekly.load = async (...args) => {
      if (failures > 0) return load(...args)
      failures += 1
      throw new Error('disk')
    }
    await ended(pull)
    expect(failures).toBe(1)
    expect(await rowOf(yesterday)).toEqual(before)
    // Tried again after a second.
    await settle(80)
    expect(await rowOf(yesterday)).not.toEqual(before)
    // The answer the download brought, not the full Purpose of the row from before.
    expect(before.pillarFractions.purpose).toBe(1)
    expect((await rowOf(yesterday)).pillarFractions.purpose).toBeCloseTo(2 / 3)
  })

  it('the app closes in between: before the end, and after the end but before the answers are read again', async () => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    await mounted(pull)
    await purposePulled(answered)
    const app = await mounted(pull)
    await createPeriodicAnswersRepository(db).putSyncRecords([
      { id: newTestId(), updatedAt: at(answered).toISOString(), deleted: false, deviceId: 'phone-b', answerType: 'who5', answeredOn: answered, value: 80, itemAnswers: null },
    ])
    await heard(app)
    pull.end()
    await mounted(pull)
    expect(await rowOf(reviewDay)).toEqual(before)
  })

  it('a phone without an account signs in while the app is open', async () => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    pull.end()
    const app = await mounted(pull)
    pull.signIn()
    await purposePulled(answered)
    await ended(pull)
    await heard(app)
    expect(await rowOf(reviewDay)).toEqual(before)
  })
})

describe('what is still followed', () => {
  beforeEach(async () => {
    await setUp()
    await pulledScores()
  })

  it.each(['before', 'after'] as const)('an answer given here for a past day during the download, read again %s its end', async (order) => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    const app = await mounted(pull)
    const day = addDays(today, -2)
    await answerPurpose(day)
    // Older answers of the account come with the download.
    await purposePulled(answered)
    if (order === 'before') await heard(app)
    expect((await rowOf(day)).score).toBe(88)
    await ended(pull)
    if (order === 'after') await heard(app)
    expect((await rowOf(day)).score).not.toBe(88)
    expect(await rowOf(reviewDay)).toEqual(before)
  })

  it('a week answered here during the download', async () => {
    const pull = firstPull()
    await mounted(pull)
    await act(async () => void (await weekly!.answerWeek('2026-11-23', { strengthDays: 2 })))
    await settle()
    await ended(pull)
    expect((await rowOf(reviewDay)).score).not.toBe(88)
  })

  it('a check-in answered here for a past day during the download', async () => {
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    await mounted(pull)
    await act(async () => latest!.answer(yesterday, { mood: 5 }))
    await act(async () => latest!.answer(addDays(today, -2), { mood: 5 }))
    await settle()
    await ended(pull)
    expect((await rowOf(addDays(today, -2))).score).not.toBe(88)
    expect(await rowOf(reviewDay)).toEqual(before)
  })

  it("another phone's change after the download", async () => {
    const pull = firstPull()
    const app = await mounted(pull)
    await ended(pull)
    expect((await rowOf(reviewDay)).score).toBe(88)
    await purposePulled(answered)
    await heard(app)
    expect((await rowOf(reviewDay)).score).not.toBe(88)
  })

  it('and the app closes before the past days are written: the next start does it', async () => {
    const state = createSyncStateRepository(db)
    await state.set(syncedUserIdKey, 'account')
    await state.set(firstFullPullKey, 'account')
    await start()
    expect((await rowOf(reviewDay)).score).toBe(88)
    // Stored by a sync pass, and nobody hears of it any more.
    await purposePulled(answered)
    await start()
    expect((await rowOf(reviewDay)).score).not.toBe(88)
    expect(await list()).toEqual([])
  })

  it('a change on a phone without an account', async () => {
    await start({ screens: <WeeklyProbe /> })
    await answerPurpose(reviewDay)
    expect((await rowOf(reviewDay)).score).not.toBe(88)
  })

  it('a change waits while it is not known whether the download ended', async () => {
    let isBroken = true
    const app = await start({
      stores: {
        hasFinishedFirstPull: async () => {
          if (isBroken) throw new Error('disk')
          return true
        },
      },
    })
    await purposePulled(answered)
    await heard(app)
    expect((await rowOf(reviewDay)).score).toBe(88)
    isBroken = false
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect((await rowOf(reviewDay)).score).not.toBe(88)
  })
})

describe('other changes the first full download brings', () => {
  it('check-ins for past days mark no day', async () => {
    await setUp()
    await pulledScores()
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    const app = await mounted(pull)
    await app.checkIns.saveAnswers(reviewDay, { mood: 5 }, { updatedAt: at(reviewDay).toISOString(), newId: newTestId })
    await act(async () => app.checkInChanges.notify())
    await ended(pull)
    await act(async () => app.checkInChanges.notify())
    await settle()
    expect(await rowOf(reviewDay)).toEqual(before)
  })

  it('a tobacco answer marks no day', async () => {
    await setUp()
    await pulledScores()
    const before = await rowOf(reviewDay)
    const pull = firstPull()
    const app = await mounted(pull)
    const smokeFreeToday = async () => (await rowOf(today)).pillarFractions.smokeFree
    const smokeFreeBefore = await smokeFreeToday()
    await db.run("UPDATE tobacco SET smoking_at_home = 1, updated_at = '2026-11-20T10:00:00.000Z'")
    await act(async () => app.tobaccoChanges.notify())
    await ended(pull)
    await act(async () => app.tobaccoChanges.notify())
    await settle()
    // The app did read the changed answer.
    expect(await smokeFreeToday()).not.toBe(smokeFreeBefore)
    expect(await rowOf(reviewDay)).toEqual(before)
  })
})
