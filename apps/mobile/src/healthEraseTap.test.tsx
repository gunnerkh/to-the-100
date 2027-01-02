import { createWeeklyReviewStateRepository, readHealthEraseCount, type CheckInAnswers } from '@tothe100/platform-storage'
import { router } from 'expo-router'
import { act, screen } from 'expo-router/testing-library'
import { AccessibilityInfo } from 'react-native'
import { emptyAnswers as emptyCheckIn } from './checkInAnswers'
import { eventually, newId, now, openPhone, press, settle, startApp, type AppOptions, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { useCheckIn, useMealLogs, useWeeklyReview } from './hooks'
import { emptyAnswers, emptyProfile, emptyTobacco, serializeAnswers } from './onboardingAnswers'
import type { SnapItem } from './snapItems'
import type { AppSync } from './sync'
import { emptyLocalState, parseLocalState, type ReviewLocalState } from './weeklyReview'

// RF-165: another phone's "Delete my health information" was just followed here, and the screens have not read again. One
// tap then must save only itself: never a list, draft or earlier meal from memory. The real screens over the app's sync;
// what tells the screens about the delete is held until the test lets it go.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const at = (hour: number) => new Date(2026, 11, 12, hour, 0).toISOString()
const today = '2026-12-12'
const yesterday = '2026-12-11'
const weekStart = '2026-12-06'
const write = { updatedAt: now.toISOString(), newId }

const hold = (sync: AppSync) => {
  let isHolding = false
  let waiting: (() => void)[] = []
  const later = (listener: () => void) => () => {
    if (isHolding) waiting.push(listener)
    else listener()
  }
  const heard: AppSync = {
    ...sync,
    onHealthErased: (listener) => sync.onHealthErased(later(listener)),
    onCheckInsChanged: (listener) => sync.onCheckInsChanged(later(listener)),
    onTableChanged: (table, listener) => sync.onTableChanged(table, later(listener)),
    onHealthConsentChanged: (listener) => sync.onHealthConsentChanged(later(listener)),
  }
  return {
    heard,
    start: () => void (isHolding = true),
    release: () => {
      isHolding = false
      const listeners = waiting
      waiting = []
      listeners.forEach((listener) => listener())
    },
  }
}

const hooks: { checkIn?: ReturnType<typeof useCheckIn>; meals?: NonNullable<ReturnType<typeof useMealLogs>>; weekly?: ReturnType<typeof useWeeklyReview> } = {}
const Probe = () => {
  hooks.checkIn = useCheckIn()
  hooks.meals = useMealLogs() ?? undefined
  hooks.weekly = useWeeklyReview()
  return null
}

type Setup = { url: string; seed?: (phone: Phone) => Promise<void>; isNewPhone?: boolean; options?: AppOptions; wheelchair?: boolean }

/** The app at `url`, all synced. `eraseHere` brings the other phone's delete; `readAgain` lets the screens hear of it. */
const openAt = async ({ url, seed, isNewPhone = false, options, wheelchair = false }: Setup) => {
  const server = createAccountServer({ erasedAt: isNewPhone ? at(5) : null })
  const auth = createSwitchableAuth(isNewPhone ? null : 'user-1')
  const phone = await openPhone({ backend: { auth, rpc: server.rpc } })
  await storeHealthDecision(phone.db, { recordedAt: at(6) })
  await openOnboardingRepository(phone.db).saveState({
    currentStep: 'save',
    answers: serializeAnswers({
      ...emptyAnswers,
      alcohol: 'yes',
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, wheelchair },
      tobacco: { ...emptyTobacco, status: 'never' },
      rhythm: { ...emptyAnswers.rhythm, reviewDay: 'sat' },
    }),
    completedAt: new Date(2026, 7, 3, 9, 0).toISOString(),
    updatedAt: now.toISOString(),
  })
  await seed?.(phone)
  if (!isNewPhone) await phone.sync.syncNow()
  const held = hold(phone.sync)
  await startApp({ ...phone, sync: held.heard }, url, { ...options, Probe })
  await eventually(() => {
    if (hooks.meals?.status !== 'ready' || hooks.weekly?.status !== 'ready' || hooks.checkIn?.status !== 'ready') throw new Error('still loading')
  })
  await settle()
  const syncNow = async () => {
    await act(async () => {
      await phone.sync.syncNow()
    })
    await settle()
  }
  return {
    phone,
    server,
    syncNow,
    /** The delete alone, for the middle of a save. */
    eraseNow: async () => {
      held.start()
      server.eraseFromAnotherPhone(at(9))
      await phone.sync.syncNow()
    },
    eraseHere: async () => {
      if (!isNewPhone) await syncNow()
      held.start()
      if (isNewPhone) auth.signIn('user-1')
      else server.eraseFromAnotherPhone(at(9))
      await syncNow()
      expect(await readHealthEraseCount(phone.db)).toBe(1)
    },
    /** Then the screens read again, and everything is sent. */
    readAgain: async () => {
      await settle()
      await act(async () => held.release())
      await settle()
      await settle()
      await syncNow()
    },
  }
}
type App = Awaited<ReturnType<typeof openAt>>

const dayOf = async ({ sync }: Phone, day: string) => {
  const [record] = await sync.checkIns.listDays(day, day)
  if (!record) return null
  const { id: _id, updatedAt: _updatedAt, day: _day, ...answers } = record
  return answers
}

/** What the phone and the server hold for `day`. The sleep times: sleepTimesSync.test.ts. */
const expectDay = async ({ phone, server }: App, day: string, answers: (Partial<CheckInAnswers> & { drinksFromLog?: true }) | null) => {
  const expected = answers && { ...emptyCheckIn, doneAt: null, ...answers }
  expect(await dayOf(phone, day)).toEqual(expected)
  const [row] = server.rows('checkins').filter((entry) => entry.day === day)
  if (!expected) {
    expect(row).toBeUndefined()
    return
  }
  expect(row).toMatchObject({
    mood: expected.mood,
    mood_tags: expected.moodTags,
    drinks: expected.drinks,
    good_groups: expected.goodGroups,
    limit_answer: expected.limitAnswer,
    limit_groups: expected.limitGroups,
    extras: expected.extras,
    done_at: null,
  })
}

const reviewState = async ({ db }: Phone) => parseLocalState(await createWeeklyReviewStateRepository(db).get('review'))
const periodic = ({ sync }: Phone) => sync.periodicAnswers.listAnswers('2026-01-01')

const seedDay = (day: string, answers: Partial<CheckInAnswers>, { isFromLog = false }: { isFromLog?: boolean } = {}) => async ({ sync }: Phone) => {
  await sync.checkIns.saveAnswers(day, answers, { ...write, isFromLog })
}

afterEach(() => jest.restoreAllMocks())

describe('check-in lists', () => {
  const seedToday = seedDay(today, { mood: 2, moodTags: ['work', 'family'], extras: ['sauna', 'hobby'], sleepStart: at(-1), sleepEnd: at(6) })
  const extrasOn = { checkInSettings: { quitDate: null, extrasTurnedOn: true } }

  it('a new mood tag, shown only under the mood that is gone: nothing', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday })
    await app.eraseHere()
    await press('checkIn.mood.option.money')
    await settle()
    expect(hooks.checkIn?.saveError).toBe(false)
    await app.readAgain()
    await expectDay(app, today, null)
    expect(app.server.rows('checkins')).toEqual([])
  })

  it('removing an old mood tag or extra leaves nothing', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday, options: extrasOn })
    await app.eraseHere()
    await press('checkIn.mood.option.work')
    await press('checkIn.extras.option.sauna')
    await app.readAgain()
    await expectDay(app, today, null)
  })

  it('a new extra: only that one', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday, options: extrasOn })
    await app.eraseHere()
    await press('checkIn.extras.option.sunscreen')
    await app.readAgain()
    await expectDay(app, today, { extras: ['sunscreen'] })
  })

  const answerFood = async () => {
    await press('checkIn.food.option.vegetables')
    await press('checkIn.food.option.fruit')
    await press('checkIn.food.limit.answer.yes')
    await press('checkIn.food.limit.option.sugaryDrinks')
    await settle()
  }

  it('a new food group and a new limit group: only those', async () => {
    const app = await openAt({ url: '/check-in' })
    await answerFood()
    await app.eraseHere()
    await press('checkIn.food.option.fish')
    await press('checkIn.food.limit.option.sweets')
    await app.readAgain()
    await expectDay(app, yesterday, { goodGroups: ['fishSeafood'], limitAnswer: true, limitGroups: ['sweetsPastries'] })
  })

  it('removing an old food group and an old limit group leaves nothing', async () => {
    const app = await openAt({ url: '/check-in' })
    await answerFood()
    await app.eraseHere()
    await press('checkIn.food.option.fruit')
    await press('checkIn.food.limit.option.sugaryDrinks')
    await app.readAgain()
    await expectDay(app, yesterday, null)
  })

  it('"Yes" on the limit question does not bring the old groups back', async () => {
    const app = await openAt({ url: '/check-in' })
    await press('checkIn.food.option.vegetables')
    await press('checkIn.food.limit.answer.no')
    await app.eraseHere()
    await press('checkIn.food.limit.answer.yes')
    await app.readAgain()
    await expectDay(app, yesterday, { limitAnswer: true, limitGroups: [] })
  })

  it('a changed bedtime does not save the old wake-up time', async () => {
    const app = await openAt({ url: '/check-in', seed: seedDay(today, { sleepStart: new Date(2026, 11, 12, 1, 0).toISOString(), sleepEnd: new Date(2026, 11, 12, 5, 0).toISOString() }) })
    await press('checkIn.sleep.answer.change')
    await app.eraseHere()
    await press('checkIn.sleep.fellAsleep.increase')
    await app.readAgain()
    // The app's standard wake-up time (07:00), as for a day without an answer.
    expect(await dayOf(app.phone, today)).toMatchObject({ sleepStart: new Date(2026, 11, 12, 1, 15).toISOString(), sleepEnd: new Date(2026, 11, 12, 7, 0).toISOString() })
  })

  it('several quick taps: all new ones are kept, nothing else', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday })
    await app.eraseHere()
    await act(async () => {
      const answer = hooks.checkIn?.answer
      void answer?.(today, { mood: 5 })
    })
    await press('checkIn.mood.option.money')
    await press('checkIn.mood.option.health')
    await press('checkIn.mood.option.money')
    await app.readAgain()
    await expectDay(app, today, { mood: 5, moodTags: ['health'] })
  })

  it('"Done" marks nothing', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday })
    await app.eraseHere()
    await press('checkIn.footer.done')
    await settle()
    // The sheet stays open, with no save error and no "Check-in done".
    expect(screen.getByTestId('checkIn.sheet')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.footer.saveError')).toBeNull()
    expect(hooks.checkIn?.toast).toBeNull()
    await app.readAgain()
    await expectDay(app, today, null)
  })

  it('a tap and then "Done": the tap is kept, the day is not done', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday })
    await app.eraseHere()
    await act(async () => {
      void hooks.checkIn?.answer(today, { mood: 5 })
      const plan = hooks.checkIn?.planNow()
      if (plan) await hooks.checkIn?.finish(plan)
    })
    await app.readAgain()
    await expectDay(app, today, { mood: 5 })
  })

  it('a new phone that signs in after an earlier delete (RF-134): the old answers stay, with the new tap', async () => {
    const app = await openAt({ url: '/check-in', seed: seedToday, isNewPhone: true })
    await app.eraseHere()
    await press('checkIn.mood.option.money')
    await press('checkIn.mood.option.work')
    await app.readAgain()
    expect(await dayOf(app.phone, today)).toMatchObject({ mood: 2, moodTags: ['family', 'money'], extras: ['sauna', 'hobby'] })
    expect(app.server.rows('checkins')).toMatchObject([{ day: today, mood: 2, mood_tags: ['family', 'money'] }])
  })
})

describe('the wheelchair question', () => {
  it.each([true, false])('is asked again on the Activity page after a delete, never taken as "No" (answer before: %s)', async (wheelchair) => {
    const app = await openAt({ url: '/area/activity', wheelchair })
    expect(screen.queryByText('Do you use a wheelchair?')).toBeNull()
    await app.eraseHere()
    await app.readAgain()
    expect(screen.getByText('Do you use a wheelchair?')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.state.notMeasured')).toBeOnTheScreen()
  })
})

describe('a confirmed meal', () => {
  const nothing = { activity: null, people: null, notSure: false, notSureReason: null, removed: false }
  const beer: SnapItem = { ...nothing, id: 'beer', section: 'drink', name: 'Beer', goodGroups: [], limitGroups: [], drink: { kind: 'beer', count: 1, volumeMl: 330, strengthPercent: null } }
  const fish: SnapItem = { ...nothing, id: 'fish', section: 'food', name: 'Fish', goodGroups: ['fishSeafood'], limitGroups: ['verySalty'], drink: null }
  const threeBeers = { goodGroups: ['vegetables'], limitGroups: ['sweetsPastries'], alcoholGrams: 42, source: 'photo' } as const
  const seedMeal = async (phone: Phone) => {
    await phone.sync.foodDays.addLog(today, { ...threeBeers, goodGroups: [...threeBeers.goodGroups], limitGroups: [...threeBeers.limitGroups] }, write)
    await seedDay(today, { goodGroups: ['vegetables'], limitAnswer: true, limitGroups: ['sweetsPastries'], drinks: 4 }, { isFromLog: true })(phone)
  }
  const confirm = (...items: SnapItem[]) => act(async () => hooks.meals?.confirm(today, items, 'photo', 'en'))

  it('keeps the new meal; its groups and drinks are only the new ones', async () => {
    const app = await openAt({ url: '/', seed: seedMeal })
    await app.eraseHere()
    await confirm(beer, fish)
    await app.readAgain()
    await expectDay(app, today, { goodGroups: ['fishSeafood'], limitAnswer: true, limitGroups: ['verySalty'], drinks: 1, drinksFromLog: true })
    expect(await app.phone.sync.foodDays.loadDay(today)).toMatchObject({ goodGroups: ['fishSeafood'], limitGroups: ['verySalty'], logCount: 1 })
    expect(app.server.rows('food_days')).toMatchObject([{ day: today, good_groups: ['fishSeafood'], limit_groups: ['verySalty'] }])
  })

  it('a delete between the meal and its check-in answers: both are gone', async () => {
    const app = await openAt({ url: '/', seed: seedMeal })
    const { addLog } = app.phone.sync.foodDays
    jest.spyOn(app.phone.sync.foodDays, 'addLog').mockImplementation(async (...log) => {
      const saved = await addLog(...log)
      await app.eraseNow()
      return saved
    })
    await confirm(beer, fish)
    await app.readAgain()
    await expectDay(app, today, null)
    expect(await app.phone.sync.foodDays.loadDay(today)).toBeNull()
  })

  it('a new phone that signs in after an earlier delete (RF-134): the earlier meals still count', async () => {
    const app = await openAt({ url: '/', seed: seedMeal, isNewPhone: true })
    await app.eraseHere()
    await confirm(beer, fish)
    await app.readAgain()
    expect(await dayOf(app.phone, today)).toMatchObject({ goodGroups: ['vegetables', 'fishSeafood'], limitGroups: ['sweetsPastries', 'verySalty'], drinks: 6 })
    expect(await app.phone.sync.foodDays.loadDay(today)).toMatchObject({ logCount: 2 })
  })
})

describe('the weekly review', () => {
  const screens = ['week', 'social', 'strength', 'who5.0', 'who5.1', 'who5.2', 'who5.3', 'who5.4', 'purpose.0', 'purpose.1', 'focus'] as const
  const state: ReviewLocalState = {
    ...emptyLocalState,
    who5Draft: { weekStart, answers: [3, 3, 3, 3, null] },
    purposeDraft: { weekStart, answers: [3, null] },
    who5SkippedMonth: '2026-10',
    quitOfferShownOn: '2026-11-01',
    plan: { weekStart, screens: [...screens] },
  }
  const seedReview = (screenId: (typeof screens)[number]) => async (phone: Phone) => {
    await phone.sync.weeklyAnswers.saveAnswers(weekStart, { socialDays: 4, callShare: 0.5, strengthDays: 2 }, write)
    await createWeeklyReviewStateRepository(phone.db).set('review', JSON.stringify({ ...state, reached: { weekStart, screen: screenId } }), write.updatedAt)
  }
  const openReview = (screenId: (typeof screens)[number], isNewPhone = false) => openAt({ url: '/weekly-review', seed: seedReview(screenId), isNewPhone })
  const noOldState = { who5SkippedMonth: null, quitOfferShownOn: null }

  it('the last WHO-5 statement: a new draft with only that answer, and no full answer', async () => {
    const app = await openReview('who5.4')
    await app.eraseHere()
    await press('weeklyReview.who5.answer.5')
    await settle()
    expect(await reviewState(app.phone)).toEqual({ ...emptyLocalState, who5Draft: { weekStart, answers: [null, null, null, null, 5] } })
    await app.readAgain()
    expect(await reviewState(app.phone)).toMatchObject({ ...noOldState, who5Draft: { weekStart, answers: [null, null, null, null, 5] }, purposeDraft: null })
    expect(await periodic(app.phone)).toEqual([])
    expect(app.server.rows('periodic_answers')).toEqual([])
  })

  it('a delete between the WHO-5 draft and the full answer: no full answer', async () => {
    const app = await openReview('who5.4')
    const { saveAnswer } = app.phone.sync.periodicAnswers
    jest.spyOn(app.phone.sync.periodicAnswers, 'saveAnswer').mockImplementationOnce(async (...answer) => {
      await app.eraseNow()
      return saveAnswer(...answer)
    })
    await press('weeklyReview.who5.answer.5')
    await app.readAgain()
    expect(await reviewState(app.phone)).toMatchObject({ who5Draft: { weekStart, answers: [null, null, null, null, 5] } })
    expect(await periodic(app.phone)).toEqual([])
    expect(app.server.rows('periodic_answers')).toEqual([])
  })

  it('the last purpose statement: the same', async () => {
    const app = await openReview('purpose.1')
    await app.eraseHere()
    await press('weeklyReview.purpose.answer.4')
    await app.readAgain()
    expect(await reviewState(app.phone)).toMatchObject({ ...noOldState, who5Draft: null, purposeDraft: { weekStart, answers: [null, 4] } })
    expect(await periodic(app.phone)).toEqual([])
    expect(app.server.rows('periodic_answers')).toEqual([])
  })

  it('a step on: none of the old state is saved', async () => {
    const app = await openReview('social')
    await app.eraseHere()
    await press('weeklyReview.continue')
    await settle()
    expect(await reviewState(app.phone)).toEqual({ ...emptyLocalState, reached: { weekStart, screen: 'strength' } })
    await app.readAgain()
    expect(await reviewState(app.phone)).toMatchObject({ ...noOldState, who5Draft: null, purposeDraft: null })
  })

  it('what the app itself saves is not saved again from memory', async () => {
    const app = await openReview('social')
    await app.eraseHere()
    await act(async () => hooks.weekly?.updateState((current) => ({ ...current, quitOfferShownOn: today }), { isAppMade: true }))
    await settle()
    expect(await reviewState(app.phone)).toEqual(emptyLocalState)
    expect(hooks.weekly?.data.state).toEqual(emptyLocalState)
    expect(hooks.weekly?.saveError).toBe(false)
  })

  it('a picked focus is kept, without the area dismissed from the old score', async () => {
    const app = await openReview('social')
    await app.eraseHere()
    await act(async () => hooks.weekly?.saveFocus({ weekStart: '2026-12-13', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: ['body'] }))
    await app.readAgain()
    expect(app.server.rows('focus')).toMatchObject([{ week_start: '2026-12-13', action: 'sleep.sameBedtime', dismissed_pillars: [] }])
  })

  it('a changed weekly answer: only that answer', async () => {
    const app = await openReview('strength')
    await app.eraseHere()
    await press('weeklyReview.strength.days.increase')
    await app.readAgain()
    expect(await app.phone.sync.weeklyAnswers.loadWeek(weekStart)).toMatchObject({ socialDays: null, callShare: null, strengthDays: 3 })
    expect(app.server.rows('weekly_answers')).toMatchObject([{ social_days: null, call_share: null, strength_days: 3 }])
  })

  it('the old answers leave the screen with the first new one, before the screens read again', async () => {
    const app = await openReview('strength')
    await app.eraseHere()
    expect(hooks.weekly?.data.weeks).toMatchObject([{ socialDays: expect.any(Number) }])
    await press('weeklyReview.strength.days.increase')
    await settle()
    expect(hooks.weekly?.data.weeks).toMatchObject([{ weekStart, socialDays: null, strengthDays: 3 }])
  })

  it('the same for an answer asked every few months', async () => {
    const app = await openReview('social')
    await app.eraseHere()
    expect(hooks.weekly?.data.state).not.toEqual(emptyLocalState)
    await act(async () => hooks.weekly?.savePeriodic({ answerType: 'groups', answeredOn: today, value: 2, itemAnswers: null }))
    await settle()
    expect(hooks.weekly?.data).toMatchObject({ state: emptyLocalState, weeks: [], periodic: [{ answerType: 'groups', value: 2 }] })
  })

  it('"In person or by phone", shown only under the social days that are gone: nothing', async () => {
    const app = await openReview('social')
    await app.eraseHere()
    await press('weeklyReview.social.answer.byPhone')
    await settle()
    expect(hooks.weekly?.saveError).toBe(false)
    await app.readAgain()
    expect(await app.phone.sync.weeklyAnswers.listWeeks('2026-01-01', '2027-01-01')).toEqual([])
    expect(app.server.rows('weekly_answers')).toEqual([])
  })

  const expectNoFocus = async (app: App) => {
    expect(hooks.checkIn?.toast).toBeNull()
    expect(hooks.weekly?.saveError).toBe(false)
    expect(await app.phone.sync.focus.listFocus('2026-01-01', '2027-01-01')).toEqual([])
    expect(app.server.rows('focus')).toEqual([])
  }

  it('a second tap on "Save my week" before the review opens again: nothing either', async () => {
    const app = await openReview('focus')
    await app.eraseHere()
    await press('weeklyReview.focus.save')
    await settle()
    await press('weeklyReview.focus.save')
    await settle()
    await expectNoFocus(app)
    await app.readAgain()
    await expectNoFocus(app)
    expect(app.server.rows('weekly_answers')).toEqual([])
  })

  it('once the review has opened again after a delete, "Save my week" works', async () => {
    const app = await openReview('focus')
    await app.eraseHere()
    await press('weeklyReview.focus.save')
    await app.readAgain()
    expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
    for (let step = 0; step < 15 && !screen.queryByTestId('weeklyReview.focus.save'); step += 1) {
      await press(screen.queryByTestId('weeklyReview.skip') ? 'weeklyReview.skip' : 'weeklyReview.continue')
      await settle()
    }
    await press('weeklyReview.focus.save')
    await settle()
    await app.syncNow()
    expect(app.server.rows('weekly_answers')).toMatchObject([{ social_days: null, completed_at: expect.any(String) }])
  })

  it('the first tap on it after another answer was saved since the delete: nothing either', async () => {
    const app = await openReview('focus')
    await app.eraseHere()
    await act(async () => hooks.weekly?.answerWeek(weekStart, { strengthDays: 1 }))
    await settle()
    await press('weeklyReview.focus.save')
    await settle()
    await app.readAgain()
    await expectNoFocus(app)
    expect(app.server.rows('weekly_answers')).toMatchObject([{ strength_days: 1, completed_at: null }])
  })

  it('after a takeover (RF-134) the review opens again where it was, and "Save my week" works', async () => {
    const app = await openReview('focus', true)
    await app.eraseHere()
    await press('weeklyReview.focus.save')
    await app.readAgain()
    expect(hooks.checkIn?.toast).toBeNull()
    await press('weeklyReview.focus.save')
    await settle()
    await app.syncNow()
    expect(app.server.rows('weekly_answers')).toMatchObject([{ social_days: 4, completed_at: expect.any(String) }])
  })

  it('"Save my week" marks nothing', async () => {
    const app = await openReview('focus')
    await app.eraseHere()
    await press('weeklyReview.focus.save')
    await settle()
    expect(hooks.checkIn?.toast).toBeNull()
    expect(hooks.weekly?.saveError).toBe(false)
    await app.readAgain()
    expect(await app.phone.sync.weeklyAnswers.listWeeks('2026-01-01', '2027-01-01')).toEqual([])
    expect(app.server.rows('weekly_answers')).toEqual([])
    expect(app.server.rows('focus')).toEqual([])
  })

  it('a new phone that signs in after an earlier delete (RF-134): the draft is still there and is completed', async () => {
    const app = await openReview('who5.4', true)
    await app.eraseHere()
    await press('weeklyReview.who5.answer.5')
    await app.readAgain()
    expect(await reviewState(app.phone)).toMatchObject({ who5SkippedMonth: '2026-10', who5Draft: { answers: [3, 3, 3, 3, 5] }, purposeDraft: state.purposeDraft, plan: state.plan })
    expect(await periodic(app.phone)).toMatchObject([{ answerType: 'who5', value: 17, itemAnswers: [3, 3, 3, 3, 5] }])
    expect(app.server.rows('periodic_answers')).toMatchObject([{ answer_type: 'who5', value: 17 }])
    expect(await app.phone.sync.weeklyAnswers.loadWeek(weekStart)).toMatchObject({ socialDays: 4, strengthDays: 2 })
  })
})

describe('the weekly focus', () => {
  const seedFocus = async ({ sync }: Phone) => {
    await sync.focus.saveFocus({ weekStart: '2026-12-10', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] }, write)
  }
  const openFocus = async (isNewPhone = false) => {
    const app = await openAt({ url: '/', seed: seedFocus, isNewPhone })
    await act(async () => router.push('/focus'))
    await eventually(() => screen.getByTestId('focus.detail.doneToday'))
    return app
  }

  it.each([
    ['"Done today"', 'focus.detail.doneToday'],
    ['"I did it yesterday"', 'focus.detail.doneYesterday'],
  ])('%s counts no day for a focus that is gone', async (_name, button) => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    const app = await openFocus()
    await app.eraseHere()
    announce.mockClear()
    await press(button)
    await settle()
    expect(screen.queryByTestId('focus.detail.state.countedToday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.state.countedYesterday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.state.saveError')).toBeNull()
    await app.readAgain()
    expect(announce).not.toHaveBeenCalled()
    expect(await app.phone.db.getAll('SELECT * FROM focus_days')).toEqual([])
    expect(app.server.rows('focus_days')).toEqual([])
  })

  it('a new phone that signs in after an earlier delete (RF-134): the tap is dropped, and the next one counts', async () => {
    const app = await openFocus(true)
    await app.eraseHere()
    await press('focus.detail.doneToday')
    await app.readAgain()
    expect(await app.phone.db.getAll('SELECT * FROM focus_days')).toEqual([])
    await press('focus.detail.doneToday')
    await eventually(() => screen.getByTestId('focus.detail.state.countedToday'))
    await app.syncNow()
    expect(app.server.rows('focus_days')).toMatchObject([{ day: today, action: 'activity.walkAfterLunch' }])
  })
})
