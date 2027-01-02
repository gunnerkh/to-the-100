import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createFocusRepository, createFoodDayRepository, eraseHealthData, type SqlDatabase } from '@tothe100/platform-storage'
import { useState, type ReactNode } from 'react'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { AreaDetailScreen, CheckInSheet, FocusDetailScreen, FocusPickerScreen } from './components'
import { OtherDaysQuestion } from './components/WeeklyReviewScreen/OtherDaysQuestion'
import { alcoholCaution } from './consts'
import { useCheckIn, useFocusOffer, useMealLogs } from './hooks'
import type { MealLogStore } from './mealLogStore'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import { emptyBaseline, emptyTobacco, type DrinkingAnswers } from './onboardingAnswers'
import type { SnapItem } from './snapItems'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-147 (Dr. Fatima, 23 Dec 2026): alcohol logged with Snap or say makes a day a day with drinks, for the offer of "An
// alcohol-free day" and its safety note only.

const today = '2026-12-02'
const freeDay = 'An alcohol-free day'
const smallerGlass = 'Choose a smaller glass'

type Answers = readonly (number | null)[]
// Check-in day -> grams, one log each.
type Logs = Readonly<Record<string, number>>

const known: WeeklyReviewSetup['onboarding'] = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'yes',
  // Answers that leave the idea open: these tests are about the drinks of the last days.
  drinking: { days: '2', usual: '2', most: '3' },
  profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}

const logOf = (alcoholGrams: number) => ({ goodGroups: [], limitGroups: [], alcoholGrams, source: 'photo' as const })

const seedOf = (logs: Logs, focus: string | null) => async (db: SqlDatabase) => {
  let ids = 0
  const options = { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => `seed-${(ids += 1)}` }
  for (const [day, grams] of Object.entries(logs)) await createFoodDayRepository(db).addLog(day, logOf(grams), options)
  if (!focus) return
  await createFocusRepository(db).saveFocus(
    { weekStart: '2026-11-30', pillar: focus.split('.')[0] ?? '', action: focus, progressDays: 0, dismissedPillars: [] },
    options,
  )
}

type Setup = Omit<WeeklyReviewSetup, 'records' | 'seed'> & { answers?: Answers; logs?: Logs; focus?: string | null }

// `answers`: one entry for each check-in day, the oldest first and today last. null: no drinks answer.
const open = async (screenUnderTest: ReactNode, { answers = [], logs = {}, focus = null, ...setup }: Setup = {}) => {
  const harness = await setUpWeeklyReview({
    now: new Date(2026, 11, 2, 14, 0),
    onboarding: known,
    records: answers.map((drinks, index) => checkInRecord(addDays(today, index - answers.length + 1), { drinks })),
    seed: seedOf(logs, focus),
    ...setup,
  })
  const app: { checkIn?: ReturnType<typeof useCheckIn>; mealLogs?: NonNullable<ReturnType<typeof useMealLogs>> } = {}
  const Probe = () => {
    app.checkIn = useCheckIn()
    app.mealLogs = useMealLogs() ?? undefined
    return null
  }
  await render(
    <harness.Providers>
      <Probe />
      {screenUnderTest}
    </harness.Providers>,
  )
  const current = () => {
    if (!app.checkIn || !app.mealLogs) throw new Error('the app is not mounted')
    return { checkIn: app.checkIn, mealLogs: app.mealLogs }
  }
  return { ...harness, current }
}

const area = <AreaDetailScreen pillar="alcohol" onOpen={jest.fn()} onBack={jest.fn()} />
const focusPage = <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />
const picker = <FocusPickerScreen onClose={jest.fn()} />

const expectArea = async ({ idea, note }: { idea: string; note: boolean }) => {
  await waitFor(() => expect(screen.getByTestId('area.detail.nextStep.makeFocus').props.accessibilityLabel).toBe(`Make it my focus: ${idea}`))
  expect(screen.queryByTestId('area.detail.alcoholCaution') !== null).toBe(note)
}

const expectFocusPageNote = async (note: boolean) => {
  await screen.findByTestId('focus.detail.doneToday')
  expect(screen.queryByTestId('focus.detail.alcoholCaution') !== null).toBe(note)
}

const beerItem: SnapItem = {
  id: 'beer',
  section: 'drink',
  name: 'Beer',
  goodGroups: [],
  limitGroups: [],
  drink: { kind: 'beer', count: 1, volumeMl: 330, strengthPercent: null },
  activity: null,
  people: null,
  notSure: false,
  notSureReason: null,
  removed: false,
}

// The days from 26 November to 2 December.
const fiveDrinkDays: Answers = [3, 3, 0, 3, 0, 3, 3]
const zeroDay = '2026-11-28'

describe('one rule on every screen that suggests the idea', () => {
  it.each<[string, Answers, Logs, { offered: boolean; note: boolean }]>([
    ['test 1, 5 days with drinks and 4 g on a "None" day', fiveDrinkDays, { [zeroDay]: 4 }, { offered: false, note: true }],
    ['test 3, 3 days with drinks and 4 g on a "None" day', [3, 3, 0, 3, 0, 0, 0], { [zeroDay]: 4 }, { offered: true, note: false }],
    ['a logged day without an answer is a known day', [3, 3, null, 0, 0, 0, 0], { [zeroDay]: 4 }, { offered: true, note: false }],
    ['test 4, today has no answer but a beer, the sixth day', [3, 3, 0, 3, 3, 3, null], { [today]: 13 }, { offered: false, note: true }],
    ['today has no answer but a beer, and the window ends today', [null, 3, 0, 0, 0, 0, 0, null], { [today]: 13 }, { offered: true, note: false }],
    ['today has no answer; a log on the first of the 7 days before makes six', [0, 3, 3, 3, 0, 3, 3, null], { '2026-11-25': 4 }, { offered: false, note: false }],
    ['today has no answer; the first of the 7 days before is read too', [0, 3, 0, 0, 3, 0, 0, null], {}, { offered: true, note: false }],
    ['a log before the window changes nothing', [0, ...fiveDrinkDays], { '2026-11-25': 4 }, { offered: true, note: false }],
    ['test 7, a log of 0 g on a "None" day', fiveDrinkDays, { [zeroDay]: 0 }, { offered: true, note: false }],
    ['a log of 0 g is no answer', [3, 3, null, 0, 0, 0, 0], { [zeroDay]: 0 }, { offered: false, note: false }],
  ])('%s', async (_name, answers, logs, { offered, note }) => {
    const areaView = await open(area, { answers, logs })
    await expectArea({ idea: offered ? freeDay : smallerGlass, note })
    // The person's answers are as they were.
    expect(areaView.checkInStore.records.map(({ drinks }) => drinks)).toEqual(answers)
    await screen.unmount()

    await open(focusPage, { answers, logs, focus: alcoholCaution.freeDayIdeaId })
    await expectFocusPageNote(!offered)
    await screen.unmount()

    await open(picker, { answers, logs })
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.alcohol'))
    expect(await screen.findByText(smallerGlass)).toBeOnTheScreen()
    expect(screen.queryByText(freeDay) !== null).toBe(offered)
  })

  it.each<[string, DrinkingAnswers]>([
    ['6 days', { days: '6', usual: '2', most: '3' }],
    ['a heavy day', { days: '2', usual: '2', most: '6plus' }],
  ])('our three questions, %s: no alcohol-free day, and the note on both pages', async (_name, drinking) => {
    const answers = [3, 3, 0, 3, 0, 0, 0]
    await open(area, { onboarding: { ...known, drinking }, answers })
    await expectArea({ idea: smallerGlass, note: true })
    await screen.unmount()
    await open(focusPage, { onboarding: { ...known, drinking }, answers, focus: alcoholCaution.freeDayIdeaId })
    await expectFocusPageNote(true)
  })

  it.each<[string, DrinkingAnswers]>([
    ['"Not sure"', { days: '2', usual: 'notSure', most: '3' }],
    ['one not answered', { days: '2', usual: '2', most: null }],
    ['"Yes" from before the questions', { days: null, usual: null, most: null }],
  ])('our three questions, %s: no alcohol-free day; the note only on its focus page', async (_name, drinking) => {
    const answers = [3, 3, 0, 3, 0, 0, 0]
    await open(area, { onboarding: { ...known, drinking }, answers })
    await expectArea({ idea: smallerGlass, note: false })
    await screen.unmount()
    await open(focusPage, { onboarding: { ...known, drinking }, answers, focus: alcoholCaution.freeDayIdeaId })
    await expectFocusPageNote(true)
  })

  it('test 5: "No or rarely" in setup, with alcohol logged on 6 of 7 days: the note and no Alcohol idea', async () => {
    const logs = Object.fromEntries([0, 1, 2, 3, 4, 5].map((ago) => [addDays(today, -ago), 4]))
    await open(area, { onboarding: { ...known, alcohol: 'noOrRarely' }, logs })
    expect(await screen.findByTestId('area.detail.alcoholCaution')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.nextStep.makeFocus')).toBeNull()
  })

  it('health on and no drinks: no note', async () => {
    await open(area, { answers: [0, 0, 0, 0, 0, 0, 0] })
    // Full points: there is no next step to wait for.
    expect(await screen.findByTestId('area.detail.points')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.alcoholCaution')).toBeNull()
  })
})

// Dr. Fatima, 23 Dec 2026: nothing is read for the note then, so what is saved must not change it.
describe.each([
  ['off', false],
  ['paused', 'paused'],
  ['never answered', 'neverAnswered'],
] as const)('health information is %s', (_name, consent) => {
  const cannotRead = async (): Promise<MealLogStore> => {
    throw new Error('cannot open')
  }
  const neverLoads = () => new Promise<MealLogStore>(() => undefined)

  it.each<[string, Setup]>([
    ['no drinks saved', {}],
    ['"None" on every day', { answers: [0, 0, 0, 0, 0, 0, 0] }],
    ['drinks on 6 days', { answers: [3, 3, 3, 3, 3, 3, 0] }],
    ['logs that are still loading', { answers: [0, 0, 0, 0, 0, 0, 0], openMealLogs: neverLoads }],
    ['logs that cannot be read', { answers: [0, 0, 0, 0, 0, 0, 0], openMealLogs: cannotRead }],
  ])('%s: the Alcohol page shows the note, and no idea', async (_case, setup) => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await open(area, { ...setup, consent })
    expect(await screen.findByTestId('area.detail.state.scoreOff')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.alcoholCaution')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.nextStep.makeFocus')).toBeNull()
    expect(screen.queryByText(freeDay)).toBeNull()
    jest.restoreAllMocks()
  })

  it.each([
    ['read', undefined],
    ['still loading', neverLoads],
  ])('the offer, with days that would allow the idea and logs that are %s: nothing is offered or waited for', async (_case, openMealLogs) => {
    const seen: { offer?: ReturnType<typeof useFocusOffer> } = {}
    const Offer = () => {
      seen.offer = useFocusOffer()
      return null
    }
    const { current } = await open(<Offer />, { answers: fiveDrinkDays, consent, ...(openMealLogs ? { openMealLogs } : {}) })
    await waitFor(() => expect(current().checkIn.status).toBe('ready'))
    if (!openMealLogs) await waitFor(() => expect(current().mealLogs.hasLoggedAlcohol(today)).toBe(false))
    expect(current().checkIn.answersFor(today)?.drinks).toBe(3)
    expect(seen.offer).toMatchObject({ alcoholCaution: true, canOfferAlcoholFreeDay: false, isLoadingAlcoholLogs: false })
  })
})

describe('a drink is logged while the idea is on screen', () => {
  // The day before yesterday and yesterday are "None", so one more day with drinks makes six.
  const answers: Answers = [3, 3, 3, 3, 3, 0, 0]

  it('test 2: "None" first and a beer later: the answer stays 0, the idea goes and the note shows', async () => {
    const { current, checkInStore } = await open(area, { answers })
    await expectArea({ idea: freeDay, note: false })
    await act(async () => current().mealLogs.confirm(today, [beerItem], 'photo', 'en'))
    await expectArea({ idea: smallerGlass, note: true })
    expect(checkInStore.records.at(-1)).toMatchObject({ day: today, drinks: 0 })
  })

  it('a second log the same day, after one without alcohol', async () => {
    const { current } = await open(area, { answers, logs: { [today]: 0 } })
    await expectArea({ idea: freeDay, note: false })
    await act(async () => current().mealLogs.confirm(today, [beerItem], 'photo', 'en'))
    await expectArea({ idea: smallerGlass, note: true })
  })

  it('logged for yesterday, from a Snap screen opened before the day changed', async () => {
    const { current } = await open(area, { answers })
    await expectArea({ idea: freeDay, note: false })
    await act(async () => current().mealLogs.confirm(addDays(today, -1), [beerItem], 'photo', 'en'))
    await expectArea({ idea: smallerGlass, note: true })
  })

  it('while the "change focus" question is open: the idea is not saved', async () => {
    const { current, repositories } = await open(area, { answers, focus: 'activity.walkAfterLunch' })
    await expectArea({ idea: freeDay, note: false })
    await fireEvent.press(screen.getByTestId('area.detail.nextStep.makeFocus'))
    await screen.findByTestId('area.changeFocus.confirm')
    await act(async () => current().mealLogs.confirm(today, [beerItem], 'photo', 'en'))
    await fireEvent.press(screen.getByTestId('area.changeFocus.confirm'))
    await act(async () => undefined)
    expect(await repositories.focus.listFocus('2026-11-01', '2026-12-31')).toMatchObject([{ action: 'activity.walkAfterLunch' }])
  })

  it('already the focus: it stays, its days still count, and the note shows', async () => {
    const { current, focusDaysRepository } = await open(focusPage, { answers, focus: alcoholCaution.freeDayIdeaId })
    await expectFocusPageNote(false)
    await act(async () => current().mealLogs.confirm(today, [beerItem], 'photo', 'en'))
    await expectFocusPageNote(true)
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeOnTheScreen()
    expect(await focusDaysRepository.listFocusDays('2026-11-30')).toHaveLength(1)
  })
})

describe('the logs change under the app', () => {
  it('sync brings an older day of the window in, and takes it away again', async () => {
    const { foodDays, pullFromOtherPhone } = await open(area, { answers: fiveDrinkDays })
    await expectArea({ idea: freeDay, note: false })
    const { id } = await foodDays.addLog(zeroDay, logOf(4), { updatedAt: 't', newId: () => 'pulled' })
    await act(async () => pullFromOtherPhone())
    await expectArea({ idea: smallerGlass, note: true })

    await foodDays.markDeleted([id])
    await act(async () => pullFromOtherPhone())
    await expectArea({ idea: freeDay, note: false })
  })

  it('"Delete my health information" takes the logged alcohol away', async () => {
    const { db, current } = await open(area, { answers: fiveDrinkDays, logs: { [zeroDay]: 4 } })
    await expectArea({ idea: smallerGlass, note: true })
    expect(current().mealLogs.hasLoggedAlcohol(zeroDay)).toBe(true)
    await eraseHealthData(db, { at: '2026-12-02T14:00:00.000Z', serverErasePending: false })
    // The erase makes the check-in load again (MF-21), and the logs follow it.
    await act(async () => current().checkIn.retry())
    await waitFor(() => expect(current().mealLogs.hasLoggedAlcohol(zeroDay)).toBe(false))
  })

  it('a new check-in day moves the window, and the logs with it', async () => {
    const clock = { now: new Date(2026, 11, 2, 23, 30) }
    // The first day of today's window has drinks and leaves it tomorrow; 4 g on 28 November keep the count at five.
    const { current } = await open(area, { answers: [3, 3, 0, 3, 0, 3, 3], logs: { '2026-11-30': 4 }, services: { now: () => clock.now } })
    await expectArea({ idea: smallerGlass, note: true })

    // After midnight it is still the same check-in day.
    clock.now = new Date(2026, 11, 3, 3, 59)
    await act(async () => current().checkIn.retry())
    await waitFor(() => expect(current().checkIn.status).toBe('ready'))
    expect(current().checkIn.checkInDay).toBe(today)
    await expectArea({ idea: smallerGlass, note: true })

    clock.now = new Date(2026, 11, 3, 4, 0)
    await act(async () => current().checkIn.retry())
    await waitFor(() => expect(current().checkIn.checkInDay).toBe('2026-12-03'))
    // Today has no answer: the 7 days before are the same days as yesterday, six of them with drinks.
    await waitFor(() => expect(screen.queryByTestId('area.detail.alcoholCaution')).toBeNull())
    await expectArea({ idea: smallerGlass, note: false })
    expect(current().mealLogs.hasLoggedAlcohol('2026-12-03')).toBe(false)
  })

  it('a time zone further west takes the day back: the window reaches one day further, and that day is read', async () => {
    const clock = { now: new Date(2026, 11, 2, 14, 0) }
    const { current } = await open(area, { answers: [0, ...fiveDrinkDays], logs: { '2026-11-24': 4 }, services: { now: () => clock.now } })
    await expectArea({ idea: freeDay, note: false })
    // Outside what was read: not known, never "no alcohol".
    expect(current().mealLogs.hasLoggedAlcohol('2026-11-24')).toBeNull()
    clock.now = new Date(2026, 11, 1, 23, 0)
    await act(async () => current().checkIn.retry())
    await waitFor(() => expect(current().mealLogs.hasLoggedAlcohol('2026-11-24')).toBe(true))
  })
})

describe('the logs are loading or cannot be read', () => {
  const heldStore = (store: MealLogStore = createMemoryMealLogStore()) => {
    let letLoad: () => void = () => undefined
    const held = new Promise<void>((resolve) => (letLoad = resolve))
    const openMealLogs = async () => {
      await held
      return store
    }
    return { openMealLogs, letLoad: () => letLoad() }
  }
  const failing = async (): Promise<MealLogStore> => {
    throw new Error('cannot open')
  }
  // The app logs the failure in development builds.
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('test 6: cannot be read: not offered on any screen, the note on the focus page and not on the area page', async () => {
    await open(area, { answers: [3, 0, 0, 3, 0, 0, 0], openMealLogs: failing })
    await expectArea({ idea: smallerGlass, note: false })
    await screen.unmount()
    await open(focusPage, { answers: [3, 0, 0, 3, 0, 0, 0], openMealLogs: failing, focus: alcoholCaution.freeDayIdeaId })
    await expectFocusPageNote(true)
  })

  it('cannot be read, with drinks answered on 6 days: the area page still shows the note', async () => {
    await open(area, { answers: [3, 3, 3, 3, 3, 3, 0], openMealLogs: failing })
    await expectArea({ idea: smallerGlass, note: true })
  })

  it('the area page waits, so the next step never changes under a finger', async () => {
    const { openMealLogs, letLoad } = heldStore()
    const { current } = await open(area, { answers: fiveDrinkDays, openMealLogs })
    await waitFor(() => expect(current().checkIn.score.status).toBe('ready'))
    expect(screen.getByTestId('area.detail.state.loading')).toBeOnTheScreen()
    await act(async () => letLoad())
    await expectArea({ idea: freeDay, note: false })
  })

  it('the focus page waits: no "Done today" before the note is known', async () => {
    const { openMealLogs, letLoad } = heldStore()
    const { current } = await open(focusPage, { answers: fiveDrinkDays, openMealLogs, focus: alcoholCaution.freeDayIdeaId })
    await waitFor(() => expect(current().checkIn.score.status).toBe('ready'))
    expect(screen.getByTestId('focus.detail.state.loading')).toBeOnTheScreen()
    await act(async () => letLoad())
    await expectFocusPageNote(false)
  })

  it('another focus does not wait for the logs', async () => {
    await open(focusPage, { openMealLogs: heldStore().openMealLogs, focus: 'activity.walkAfterLunch' })
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeOnTheScreen()
  })

  it('the check-ins cannot be read: the focus page does not wait for ever, and shows the note', async () => {
    const harness = await setUpWeeklyReview({ now: new Date(2026, 11, 2, 14, 0), onboarding: known, seed: seedOf({}, alcoholCaution.freeDayIdeaId) })
    harness.checkInStore.loadDays = async () => {
      throw new Error('cannot read')
    }
    await render(<harness.Providers>{focusPage}</harness.Providers>)
    expect(await screen.findByTestId('focus.detail.alcoholCaution')).toBeOnTheScreen()
  })

  it('"Choose a focus" waits', async () => {
    const { openMealLogs, letLoad } = heldStore()
    const { current } = await open(picker, { answers: fiveDrinkDays, openMealLogs })
    await waitFor(() => expect(current().checkIn.score.status).toBe('ready'))
    await act(async () => undefined)
    expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
    await act(async () => letLoad())
    expect(await screen.findByTestId('weeklyReview.focus.save')).toBeOnTheScreen()
  })
})

it('test 8: nothing else changes: the same score, and older logs stay out of the cards and the weekly review', async () => {
  const scoreWith = async (logs: Logs) => {
    const { current } = await open(area, { answers: fiveDrinkDays, logs })
    await waitFor(() => expect(current().checkIn.score.status).toBe('ready'))
    await waitFor(() => expect(current().mealLogs.status).toBe('ready'))
    const { score } = current().checkIn
    const { forDay } = current().mealLogs
    const shown = [0, 1, 2, 4].map((ago) => forDay(addDays(today, -ago))?.alcoholGrams ?? null)
    await screen.unmount()
    return { result: score.status === 'ready' ? score.result : null, shown }
  }
  const before = await scoreWith({})
  const after = await scoreWith({ [zeroDay]: 4, '2026-11-30': 4, '2026-12-01': 4, [today]: 4 })
  expect(after.result).not.toBeNull()
  expect(after.result).toEqual(before.result)
  // Today and yesterday only, as before.
  expect(after.shown).toEqual([4, 4, null, null])
})

// RF-211 (Dr. Fatima, step 1 rulings 5.10): a confirmed drink fills in that day's check-in after "No or rarely" too.
describe('a drink logged after "No or rarely"', () => {
  type App = Awaited<ReturnType<typeof open>>
  const rarely = { onboarding: { ...known, alcohol: 'noOrRarely' as const } }
  const yesterday = addDays(today, -1)
  const toldUs = "You told us you don't drink"
  const drinksOn = ({ checkInStore }: App, day: string) => checkInStore.records.find((record) => record.day === day)?.drinks ?? null
  const alcoholArea = ({ current }: App) => {
    const { score } = current().checkIn
    if (score.status !== 'ready') throw new Error('no score yet')
    return score.result.pillars.find(({ id }) => id === 'alcohol')
  }
  const log = async ({ current }: App, day: string, item = beerItem) => {
    await waitFor(() => expect(current().mealLogs.status).toBe('ready'))
    await act(async () => current().mealLogs.confirm(day, [item], 'photo', 'en'))
  }
  // 0 g of an alcoholic kind: no item can be entered like this today, but the rule must hold for a 0% beer too.
  const zeroBeer: SnapItem = { ...beerItem, drink: { kind: 'beer', count: 0, volumeMl: 330, strengthPercent: null } }

  it('fills the day in: Alcohol is not measured instead of full points, and "You told us" goes', async () => {
    const app = await open(area, rarely)
    expect(await screen.findByText(toldUs)).toBeOnTheScreen()
    expect(alcoholArea(app)).toMatchObject({ measured: true, earned: 6 })

    await log(app, today)
    await waitFor(() => expect(drinksOn(app, today)).toBe(1))
    expect(alcoholArea(app)).toMatchObject({ measured: false })
    expect(screen.queryByText(toldUs)).toBeNull()
    expect(screen.queryByTestId('area.detail.nextStep.makeFocus')).toBeNull()
  })

  it('the check-in shows the number, and a correction to "None" stays, also after a second log', async () => {
    const opened: { open?: () => void } = {}
    const Sheet = () => {
      const [isOpen, setIsOpen] = useState(false)
      opened.open = () => setIsOpen(true)
      return isOpen ? <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} /> : null
    }
    const app = await open(<Sheet />, rarely)
    await log(app, today)
    await act(async () => opened.open?.())
    expect(await screen.findByTestId('checkIn.drinks.answer.1')).toBeSelected()

    await fireEvent.press(screen.getByTestId('checkIn.drinks.answer.none'))
    await waitFor(() => expect(drinksOn(app, today)).toBe(0))
    expect(alcoholArea(app)).toMatchObject({ measured: true, earned: 6 })
    await log(app, today)
    expect(drinksOn(app, today)).toBe(0)
    expect(app.current().checkIn.asksDrinksOn(today)).toBe(true)
  })

  it('only the day with the logged drink is asked', async () => {
    const app = await open(null, rarely)
    await log(app, yesterday)
    await waitFor(() => expect(app.current().checkIn.asksDrinksOn(yesterday)).toBe(true))
    expect(app.current().checkIn.asksDrinksOn(today)).toBe(false)
    expect(app.current().checkIn.planNow().cards.map(({ card }) => card)).toEqual(['sleep', 'mood', 'food'])
  })

  it('a log from before is not filled in afterwards', async () => {
    const app = await open(null, { ...rarely, logs: { [yesterday]: 13 } })
    await waitFor(() => expect(app.current().mealLogs.hasLoggedAlcohol(yesterday)).toBe(true))
    expect(drinksOn(app, yesterday)).toBeNull()
    await waitFor(() => expect(alcoholArea(app)).toMatchObject({ measured: true, earned: 6 }))
  })

  // The older log has 13 g and the beer about 13 g: 2.6 drinks.
  it('a new beer on a day with a log from before fills in the total of that day', async () => {
    const app = await open(null, { ...rarely, logs: { [today]: 13 } })
    await log(app, today)
    await waitFor(() => expect(drinksOn(app, today)).toBe(3))
  })

  it('a 0% beer on a day with a log from before fills in nothing', async () => {
    const app = await open(null, { ...rarely, logs: { [today]: 13 } })
    await log(app, today, zeroBeer)
    expect(app.current().mealLogs.forDay(today)?.alcoholGrams).toBe(13)
    expect(drinksOn(app, today)).toBeNull()
  })

  it.each<[string, () => Promise<MealLogStore>]>([
    ['not read yet', () => new Promise<never>(() => undefined)],
    ['that cannot be read', async () => Promise.reject(new Error('disk'))],
  ])('a check-in opened with logs %s has the card for a day with an answer', async (_name, openMealLogs) => {
    const app = await open(null, { ...rarely, answers: [1], openMealLogs })
    await waitFor(() => expect(app.current().checkIn.status).toBe('ready'))
    expect(app.current().mealLogs.status).not.toBe('ready')
    expect(app.current().checkIn.planNow().cards.map(({ card }) => card)).toContain('drinks')
  })

  it('health information off: the log is refused and nothing is filled in (RF-250)', async () => {
    const app = await open(null, { ...rarely, consent: false })
    await expect(log(app, today)).rejects.toMatchObject({ code: 'healthConsentRequired' })
    expect(drinksOn(app, today)).toBeNull()
  })

  it('"Fill in other days" has the card on that day only', async () => {
    const app = await open(<OtherDaysQuestion onAnswer={jest.fn()} days={[yesterday, addDays(today, -2)].map((day) => ({ day, asksFood: true }))} scrollRef={{ current: null }} />, rarely)
    await log(app, yesterday)
    await fireEvent.press(await screen.findByTestId('weeklyReview.otherDays.day0'))
    expect(await screen.findByTestId('weeklyReview.otherDays.drinks.answer.1')).toBeSelected()
    await fireEvent.press(screen.getByTestId('weeklyReview.otherDays.day1'))
    expect(screen.queryByTestId('weeklyReview.otherDays.drinks')).toBeNull()
  })
})
