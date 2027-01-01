import { en } from '@tothe100/core-i18n'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { AccessibilityInfo } from 'react-native'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { CheckInSheet, HomeScreen, NotSavedToastHost, SnapScreen, WeeklyReviewScreen } from './components'
import { createFakeAiExtractClient } from './fakeAiExtractClient'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useOnboarding, type CheckInContextValue } from './hooks'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-250, part 5: the health agreement stops counting between the tap and the save, in the check-in, a meal log and "Fill in
// other days". Mood, food, sleep, Extras and "Done" are saved on this phone without a message (design README 7.1).

jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const today = '2026-11-30'
const monday = new Date(2026, 10, 30, 15, 0)
const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'yes' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}
const reason = /That wasn't saved, because health information is off\.$/

let announce: jest.SpyInstance
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  announce.mockClear()
})
afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
  jest.restoreAllMocks()
})
const timesRead = () => announce.mock.calls.filter(([said]) => reason.test(String(said))).length

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
const press = async (...testIDs: string[]) => {
  for (const testID of testIDs) await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const isHandler = (value: unknown): value is (event: object) => void => typeof value === 'function'
const pressTogether = async (...testIDs: string[]) => {
  const handlers = testIDs.map((testID) => {
    const onClick: unknown = screen.getByTestId(testID).props.onClick
    if (!isHandler(onClick)) throw new Error(`${testID} has no handler`)
    return onClick
  })
  await act(async () => handlers.forEach((onClick) => onClick({ nativeEvent: {}, stopPropagation: () => undefined, persist: () => undefined })))
  await settle()
}

type Hooks = { checkIn?: CheckInContextValue; turnOff?: () => Promise<unknown> }
const openPage = async (page: ReactElement, setup: WeeklyReviewSetup = {}) => {
  const harness = await setUpWeeklyReview({ onboarding, now: monday, ...setup })
  const hooks: Hooks = {}
  const Probe = () => {
    hooks.checkIn = useCheckIn()
    const { recordHealthConsent } = useOnboarding()
    hooks.turnOff = () => recordHealthConsent(false, 'en')
    return null
  }
  await render(
    <harness.Providers>
      {page}
      <Probe />
      <NotSavedToastHost />
    </harness.Providers>,
  )
  const refuse = async () => {
    harness.checkInStore.refusesAs = 'healthOff'
    await storeHealthDecision(harness.db, { granted: false, recordedAt: '2026-11-30T14:00:00.000Z' })
  }
  const record = (day = today) => harness.checkInStore.records.find((one) => one.day === day) ?? null
  return { ...harness, hooks, refuse, record, count: notSavedToast.count() }
}

describe('the check-in', () => {
  const openCheckIn = async (setup: WeeklyReviewSetup = {}) => {
    const props = { onClose: jest.fn(), onFinished: jest.fn() }
    const app = await openPage(<CheckInSheet {...props} onNeedHelp={jest.fn()} />, setup)
    await screen.findByTestId('checkIn.mood.answer.4')
    return { ...app, ...props }
  }
  const expectLine = () => {
    expect(screen.getByTestId('notSaved.line')).toHaveTextContent(reason)
    expect(screen.queryByText(/[Tt]ry again/)).toBeNull()
    expect(notSavedToast.current()).toBeNull()
  }

  it('alcohol: the line above Done, and the answer goes back; the next answer is saved and takes the line away', async () => {
    const app = await openCheckIn({ records: [checkInRecord(today, { drinks: 1 })] })
    await app.refuse()
    await press('checkIn.drinks.answer.2')
    expectLine()
    expect(screen.getByTestId('checkIn.drinks.answer.1')).toBeSelected()
    expect(timesRead()).toBe(1)
    await press('checkIn.mood.answer.4')
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
    expect(app.record()).toMatchObject({ drinks: 1, mood: 4 })
  })

  it('several quick taps on alcohol: one line, read once', async () => {
    const app = await openCheckIn()
    await app.refuse()
    // Each save takes a moment, so the page is drawn between them.
    const { saveAnswers } = app.checkInStore
    app.checkInStore.saveAnswers = async (...values) => (await new Promise((resolve) => setTimeout(resolve, 10)), saveAnswers(...values))
    await pressTogether('checkIn.drinks.answer.1', 'checkIn.drinks.answer.2', 'checkIn.drinks.answer.1')
    await settle()
    await settle()
    expectLine()
    expect(timesRead()).toBe(1)
    expect(app.record()).toBeNull()
  })

  it('alcohol and mood in one moment: mood is saved, and the line still says it', async () => {
    const app = await openCheckIn()
    await app.refuse()
    await pressTogether('checkIn.drinks.answer.1', 'checkIn.mood.answer.4')
    expectLine()
    expect(app.record()).toMatchObject({ drinks: null, mood: 4 })
  })

  it('mood, food and Done: saved without a message', async () => {
    const app = await openCheckIn()
    await app.refuse()
    await press('checkIn.mood.answer.4', 'checkIn.food.option.noneOfThese', 'checkIn.footer.done')
    expect(app.onFinished).toHaveBeenCalledTimes(1)
    expect(app.record()).toMatchObject({ mood: 4, goodGroups: [], doneAt: expect.any(String) })
    expect([notSavedToast.count() - app.count, timesRead()]).toEqual([0, 0])
  })

  it('opened while health information is off: no alcohol card, and the others are saved without a message', async () => {
    const app = await openCheckIn({ consent: false })
    await app.refuse()
    expect(screen.queryByTestId('checkIn.drinks')).toBeNull()
    await press('checkIn.mood.answer.4')
    expect(app.record()).toMatchObject({ mood: 4 })
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
  })

  it('only alcohol, then Done at once: the day is not done, and the line says it', async () => {
    const app = await openCheckIn()
    await app.refuse()
    await pressTogether('checkIn.drinks.answer.1', 'checkIn.footer.done')
    expectLine()
    expect(app.onClose).not.toHaveBeenCalled()
    expect(app.onFinished).not.toHaveBeenCalled()
    expect(app.record()).toBeNull()
  })

  it.each([
    ['Done', 'checkIn.footer.done'],
    ['Close', 'checkIn.sheet.close'],
  ])('alcohol, then %s at once: the toast on the next page, without "Changes saved."', async (_name, button) => {
    const app = await openCheckIn({ records: [checkInRecord(today, { mood: 4, doneAt: '2026-11-30T10:00:00.000Z' })] })
    await app.refuse()
    await pressTogether('checkIn.drinks.answer.1', button)
    await waitFor(() => expect(app.onClose).toHaveBeenCalledTimes(1))
    expect([notSavedToast.current(), notSavedToast.count() - app.count]).toEqual(['healthOff', 1])
    expect(app.hooks.checkIn?.toast).toBeNull()
  })

  it.each([
    ['nothing else changed: no "Changes saved."', [], null],
    ['a mood saved after it: "Changes saved."', ['checkIn.mood.answer.5'], 'changesSaved'],
  ])('alcohol refused, then Done on a day done before, %s', async (_name, taps, toast) => {
    const app = await openCheckIn({ records: [checkInRecord(today, { mood: 4, doneAt: '2026-11-30T10:00:00.000Z' })] })
    await app.refuse()
    await press('checkIn.drinks.answer.1')
    await press(...taps, 'checkIn.footer.done')
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expect(app.hooks.checkIn?.toast).toBe(toast)
    // The line has said it.
    expect(notSavedToast.count()).toBe(app.count)
  })

  it('an answer that fails just before Done keeps the page open, with "Try again."', async () => {
    const app = await openCheckIn()
    app.checkInStore.failNextWrite = true
    await pressTogether('checkIn.mood.answer.4', 'checkIn.footer.done')
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeOnTheScreen()
    expect(app.onFinished).not.toHaveBeenCalled()
    await press('checkIn.mood.answer.4')
    expect(screen.queryByTestId('checkIn.footer.saveError')).toBeNull()
    await press('checkIn.footer.done')
    expect(app.onFinished).toHaveBeenCalledTimes(1)
  })

  it('one answer fails and a later one is saved just before Done: the page stays and says so', async () => {
    const app = await openCheckIn()
    app.checkInStore.failNextWrite = true
    await pressTogether('checkIn.mood.answer.4', 'checkIn.food.option.noneOfThese', 'checkIn.footer.done')
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeOnTheScreen()
    expect(app.onFinished).not.toHaveBeenCalled()
    await press('checkIn.mood.answer.4')
    expect(screen.queryByTestId('checkIn.footer.saveError')).toBeNull()
    await press('checkIn.footer.done')
    expect(app.onFinished).toHaveBeenCalledTimes(1)
  })

  it.each(['saveAnswers', 'setDoneAt'] as const)('an answer that fails while Done waits for `%s` keeps the page open, with "Try again."', async (name) => {
    const app = await openCheckIn()
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const { saveAnswers, setDoneAt } = app.checkInStore
    if (name === 'saveAnswers') jest.spyOn(app.checkInStore, name).mockImplementationOnce(async (...values) => held.then(() => saveAnswers(...values)))
    else jest.spyOn(app.checkInStore, name).mockImplementationOnce(async (...values) => held.then(() => setDoneAt(...values)))
    await pressTogether('checkIn.mood.answer.4', 'checkIn.footer.done')
    jest.spyOn(app.checkInStore, 'saveAnswers').mockRejectedValueOnce(new Error('disk full'))
    await press('checkIn.food.option.noneOfThese')
    await act(async () => write())
    await settle()
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeOnTheScreen()
    expect(app.onFinished).not.toHaveBeenCalled()
    expect(app.onClose).not.toHaveBeenCalled()
    await press('checkIn.food.option.noneOfThese', 'checkIn.footer.done')
    expect(app.onFinished).toHaveBeenCalledTimes(1)
    expect(app.onClose).not.toHaveBeenCalled()
  })

  it('a weekly number that has already failed when the day is marked as done keeps the page open; the next Done opens the finished page', async () => {
    const app = await openCheckIn()
    await screen.findByTestId('checkIn.catchUp.days')
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const { setDoneAt } = app.checkInStore
    jest.spyOn(app.checkInStore, 'setDoneAt').mockImplementationOnce(async (...values) => held.then(() => setDoneAt(...values)))
    await press('checkIn.mood.answer.4', 'checkIn.footer.done')
    jest.spyOn(app.weeklyReviewStore, 'saveWeeklyAnswers').mockRejectedValueOnce(new Error('disk full'))
    await press('checkIn.catchUp.days.increase')
    await act(async () => write())
    await settle()
    expect(app.onFinished).not.toHaveBeenCalled()
    expect(app.onClose).not.toHaveBeenCalled()
    await press('checkIn.catchUp.days.increase', 'checkIn.footer.done')
    expect(app.onFinished).toHaveBeenCalledTimes(1)
    expect(app.onClose).not.toHaveBeenCalled()
  })

  it.each([
    ['Done', 'checkIn.footer.done'],
    ['Close', 'checkIn.sheet.close'],
  ])('one answer fails and another is refused at Done: first the failure, and the reason at the next %s', async (_name, button) => {
    const app = await openCheckIn({ records: [checkInRecord(today, { mood: 4, doneAt: '2026-11-30T10:00:00.000Z' })] })
    await screen.findByTestId('checkIn.catchUp.days')
    await app.refuse()
    jest.spyOn(app.weeklyReviewStore, 'saveWeeklyAnswers').mockRejectedValueOnce(new Error('disk full'))
    await pressTogether('checkIn.catchUp.days.increase', 'checkIn.drinks.answer.1', 'checkIn.footer.done')
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeOnTheScreen()
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
    expect(app.onClose).not.toHaveBeenCalled()
    await press(button)
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expect([notSavedToast.current(), notSavedToast.count() - app.count]).toEqual(['healthOff', 1])
    expect(app.hooks.checkIn?.toast).toBeNull()
  })

  it('refused while the line of a failed answer is still there: only the failure shows, and the next page says the reason', async () => {
    const app = await openCheckIn()
    app.checkInStore.failNextWrite = true
    await press('checkIn.mood.answer.4')
    await app.refuse()
    await press('checkIn.drinks.answer.1')
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeOnTheScreen()
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
    await press('checkIn.sheet.close')
    expect([notSavedToast.current(), notSavedToast.count() - app.count]).toEqual(['healthOff', 1])
  })

  it.each([
    ['no health app', undefined],
    ['a connected health app', 'connected' as const],
  ])('the app itself hears of the "no" while the check-in is open, with %s: the alcohol card stays, a tap is refused, mood is saved', async (_name, healthConnection) => {
    const app = await openCheckIn(healthConnection ? { onboarding: { ...onboarding, healthConnection } } : {})
    await app.refuse()
    await act(async () => void (await app.hooks.turnOff?.()))
    await settle()
    await press('checkIn.drinks.answer.1')
    expectLine()
    await press('checkIn.mood.answer.4', 'checkIn.footer.done')
    expect(app.onFinished).toHaveBeenCalledTimes(1)
    expect(app.record()).toMatchObject({ mood: 4, drinks: null, doneAt: expect.any(String) })
    expect(notSavedToast.count()).toBe(app.count)
  })

  it('"Clear" on alcohol works, without a message', async () => {
    const app = await openCheckIn({ records: [checkInRecord(today, { drinks: 1, mood: 4 })] })
    await app.refuse()
    await press('checkIn.drinks.clear')
    expect(app.record()).toMatchObject({ drinks: null, mood: 4 })
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
  })

  it.each([
    ['works', false],
    ['is refused', true],
  ])('Close while an alcohol answer is being saved and it %s: closed once, and only a refusal is said', async (_name, isRefused) => {
    const app = await openCheckIn()
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const { saveAnswers } = app.checkInStore
    app.checkInStore.saveAnswers = async (...values) => (await held, saveAnswers(...values))
    await press('checkIn.drinks.answer.1', 'checkIn.sheet.close')
    expect(app.onClose).toHaveBeenCalledTimes(1)
    if (isRefused) await app.refuse()
    await act(async () => write())
    await settle()
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expect(notSavedToast.count()).toBe(app.count + (isRefused ? 1 : 0))
    expect(app.record()?.drinks ?? null).toBe(isRefused ? null : 1)
  })

  it('smoke-free: the line, and the answer goes back', async () => {
    const { Providers, store } = setUpCheckIn({ settings: { quitDate: '2026-11-25', extrasTurnedOn: false } })
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>,
    )
    await screen.findByTestId('checkIn.smokeFree.answer.yes')
    store.refusesAs = 'healthOff'
    await press('checkIn.smokeFree.answer.yes')
    expectLine()
    expect(screen.getByTestId('checkIn.smokeFree.answer.yes')).not.toBeSelected()
    expect(store.records).toEqual([])
  })
})

describe('a meal log', () => {
  const openSnap = async (words: string, withHome = false) => {
    let ids = 0
    const services = {
      isAvailable: true,
      client: createFakeAiExtractClient({ delayMs: 0, now: () => monday }),
      capture: { takePhoto: jest.fn(), choosePhoto: jest.fn(), openSettings: jest.fn() },
      consent: createMemoryAiConsentGate(),
      timeZone: 'Asia/Baku',
      newId: () => `item-${(ids += 1)}`,
    }
    const props = { onClose: jest.fn(), onSaved: jest.fn(), onChooseFoods: jest.fn() }
    const snap = <SnapScreen services={services} needHelpServices={fakeNeedHelpServices()} startWith="voice" {...props} />
    const app = await openPage(withHome ? <>{snap}<HomeScreen onOpen={jest.fn()} /></> : snap)
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), words)
    await press('snap.voice.continue')
    await screen.findByTestId('snap.confirm.looksRight')
    const foodDay = () => app.foodDays.loadDay(today)
    return { ...app, ...props, foodDay }
  }

  it('with alcohol: all of it is refused, and the page says why; without the beer it is saved', async () => {
    const app = await openSnap('lentil soup and a beer')
    await app.refuse()
    await press('snap.confirm.looksRight')
    expect(screen.getByTestId('notSaved.line')).toHaveTextContent(reason)
    expect(screen.queryByTestId('snap.confirm.saveError')).toBeNull()
    expect(screen.queryByText(/[Tt]ry again/)).toBeNull()
    expect(app.onClose).not.toHaveBeenCalled()
    expect([await app.foodDay(), app.record()]).toEqual([null, null])

    const beer = screen.getAllByTestId(/^snap\.confirm\.item\.\d\.remove$/).at(-1)
    if (!beer) throw new Error('no item to remove')
    await fireEvent.press(beer)
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
    await press('snap.confirm.looksRight')
    expect(app.onSaved).toHaveBeenCalledTimes(1)
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expect(await app.foodDay()).toMatchObject({ alcoholGrams: 0 })
    expect(app.record()).toMatchObject({ drinks: null })
    expect(app.record()?.goodGroups?.length).toBeGreaterThan(0)
  })

  it('"Looks right" tapped twice in one moment: refused with one line, read once', async () => {
    const app = await openSnap('lentil soup and a beer')
    await app.refuse()
    await pressTogether('snap.confirm.looksRight', 'snap.confirm.looksRight')
    expect(screen.getAllByTestId('notSaved.line')).toHaveLength(1)
    expect(await app.foodDay()).toBeNull()
  })

  it('✕ while a log fails for another reason: the usual message, not the reason', async () => {
    const app = await openSnap('a beer', true)
    jest.spyOn(app.mealLogStore, 'addLog').mockRejectedValueOnce(new Error('disk full'))
    await pressTogether('snap.confirm.looksRight', 'snap.confirm.close')
    expect(screen.getByTestId('home.logNotSaved')).toHaveTextContent(new RegExp(en.snap.notSaved.replace('.', '\\.')))
  })

  it('"Looks right" tapped twice in one moment: saved once', async () => {
    const app = await openSnap('lentil soup and a beer')
    const add = jest.spyOn(app.mealLogStore, 'addLog')
    await pressTogether('snap.confirm.looksRight', 'snap.confirm.looksRight')
    expect(add).toHaveBeenCalledTimes(1)
    expect(app.onSaved).toHaveBeenCalledTimes(1)
  })

  it('without alcohol: saved, without a reason', async () => {
    const app = await openSnap('lentil soup')
    await app.refuse()
    await press('snap.confirm.looksRight')
    expect(app.onSaved).toHaveBeenCalledTimes(1)
    expect(await app.foodDay()).not.toBeNull()
    expect(notSavedToast.count()).toBe(app.count)
  })

  it('refused after ✕: Home says why until "Close", without "Saved to today."', async () => {
    const app = await openSnap('a beer', true)
    await app.refuse()
    await pressTogether('snap.confirm.looksRight', 'snap.confirm.close')
    expect(screen.getByTestId('home.logNotSaved')).toHaveTextContent(/That wasn't saved, because health information is off\./)
    expect(screen.queryByText(en.snap.notSaved)).toBeNull()
    expect(app.onSaved).not.toHaveBeenCalled()
    await press('home.logNotSaved.close')
    expect(screen.queryByTestId('home.logNotSaved')).toBeNull()
  })

  it('no alcoholic drink is offered once the agreement has stopped; what is in the list keeps its own kind', async () => {
    const app = await openSnap('a beer')
    const look = async () => {
      await press('snap.confirm.add', 'snap.add.section.drink')
      await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'be')
      const isSuggested = screen.queryByText('Beer') !== null
      await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'Something')
      await press('snap.add.add')
      const kinds = ['beer', 'wine', 'spirits', 'otherAlcohol'].filter((kind) => screen.queryByTestId(`snap.editDrink.kind.${kind}`))
      expect(screen.getByTestId('snap.editDrink.kind.water')).toBeSelected()
      await press('snap.editDrink.remove')
      return [isSuggested, ...kinds]
    }
    expect(await look()).toEqual([true, 'beer', 'wine', 'spirits', 'otherAlcohol'])
    await act(async () => void (await app.hooks.turnOff?.()))
    await settle()
    expect(await look()).toEqual([false])
    await press('snap.confirm.item.0.change')
    expect(screen.getByTestId('snap.editDrink.kind.beer')).toBeSelected()
    expect(screen.queryByTestId('snap.editDrink.kind.wine')).toBeNull()
    await press('snap.editDrink.kind.notAlcohol', 'snap.editDrink.kind.tea')
    expect(screen.queryByTestId('snap.editDrink.kind.beer')).toBeNull()
  })
})

describe('"Fill in other days" in the weekly review', () => {
  const openReview = async (screens = ['week', 'otherDays', 'focus']) => {
    const onClose = jest.fn()
    const weekStart = '2026-11-23'
    const app = await openPage(<WeeklyReviewScreen mode="edit" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />, {
      now: new Date(2026, 10, 29, 15, 0),
      seed: async (db) => {
        await createWeeklyAnswersRepository(db).markCompleted(weekStart, '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week' })
        await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify({ plan: { weekStart, screens } })])
      },
    })
    if (screens[1] === 'otherDays') await press('weeklyReview.otherDays.day0')
    return { ...app, onClose }
  }

  it('alcohol: the review closes once, with the toast', async () => {
    const app = await openReview()
    await app.refuse()
    await pressTogether('weeklyReview.otherDays.drinks.answer.1', 'weeklyReview.otherDays.drinks.answer.2', 'weeklyReview.edit.done')
    expect(app.onClose.mock.calls).toEqual([[null]])
    expect([notSavedToast.current(), notSavedToast.count() - app.count]).toEqual(['healthOff', 1])
    expect(app.checkInStore.records).toEqual([])
  })

  it('alcohol refused and then food at once: the food is saved, and the review closes once with the reason', async () => {
    const app = await openReview()
    await app.refuse()
    await pressTogether('weeklyReview.otherDays.drinks.answer.1', 'weeklyReview.otherDays.food.option.noneOfThese')
    expect(app.onClose.mock.calls).toEqual([[null]])
    expect(notSavedToast.count()).toBe(app.count + 1)
    expect(app.record('2026-11-28')).toMatchObject({ goodGroups: [], drinks: null })
  })

  it.each<[string, string[]]>([
    ['an answer that fails', []],
    ['one that fails and a later one that works', ['weeklyReview.otherDays.drinks.answer.1']],
  ])('%s, then Done at once: the review stays with its line, and closes once the answer is saved', async (_name, later) => {
    const app = await openReview()
    app.checkInStore.failNextWrite = true
    await pressTogether('weeklyReview.otherDays.food.option.noneOfThese', ...later, 'weeklyReview.edit.done')
    expect(app.onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
    expect(announce.mock.calls.filter(([said]) => said === en.weeklyReview.saveError)).toHaveLength(1)
    await press('weeklyReview.otherDays.food.option.noneOfThese')
    expect(screen.queryByTestId('weeklyReview.saveError')).toBeNull()
    await press('weeklyReview.edit.done')
    expect(app.onClose.mock.calls).toEqual([['changesSaved']])
    expect(app.record('2026-11-28')).toMatchObject({ goodGroups: [] })
  })

  it('one fails and a later one is saved while Done waits for an older answer: the review stays with its line', async () => {
    const app = await openReview(['week', 'groups', 'otherDays', 'focus'])
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const { savePeriodic } = app.weeklyReviewStore
    jest.spyOn(app.weeklyReviewStore, 'savePeriodic').mockImplementation(async (...values) => held.then(() => savePeriodic(...values)))
    await press('weeklyReview.groups.answer.no')
    await press('weeklyReview.otherDays.day0')
    await press('weeklyReview.edit.done')
    app.checkInStore.failNextWrite = true
    await press('weeklyReview.otherDays.food.option.noneOfThese')
    await press('weeklyReview.otherDays.drinks.answer.1')
    await act(async () => write())
    await settle()
    expect(app.onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
  })

  it('an answer that failed earlier: Done never says "Changes saved."', async () => {
    const app = await openReview()
    app.checkInStore.failNextWrite = true
    await press('weeklyReview.otherDays.food.option.noneOfThese')
    await press('weeklyReview.edit.done')
    expect(app.onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
  })

  it('food: saved, and the review stays', async () => {
    const app = await openReview()
    await app.refuse()
    await press('weeklyReview.otherDays.food.option.noneOfThese')
    expect(app.record('2026-11-28')).toMatchObject({ goodGroups: [] })
    expect(app.onClose).not.toHaveBeenCalled()
    expect(notSavedToast.count()).toBe(app.count)
  })
})
