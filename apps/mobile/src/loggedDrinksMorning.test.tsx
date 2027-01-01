import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createCheckInRepository } from '@tothe100/platform-storage'
import { checkInRecord, setUpCheckIn, type MemoryCheckInStore } from './checkInTestHarness'
import { CheckInSheet, MealLogProvider } from './components'
import { useCheckIn, useMealLogs } from './hooks'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import type { OnboardingAnswers } from './onboardingAnswers'
import { db, latest, list, options, rowOf, setUp, setUpScoreHistoryTests, settle, start, yesterday as scoredYesterday } from './scoreHistoryOnePhoneTestHarness'
import type { SnapItem } from './snapItems'

// RF-212 (scoring spec 6.8, daily check-in 4.3): a number of drinks that a log filled in can be corrected the next morning, and
// the person's own answer stays, also when it is the same number.

const logDay = '2026-11-29'
const evening = new Date(2026, 10, 29, 21, 0)
const nextMorning = new Date(2026, 10, 30, 8, 0)
const nextNoon = new Date(2026, 10, 30, 12, 0)

/** 0.33 l: 13 g, so 1 drink. */
const beer = ({ volumeMl = 330, count = 1 }: { volumeMl?: number; count?: number } = {}): SnapItem => ({
  id: 'beer',
  section: 'drink',
  name: 'Beer',
  goodGroups: [],
  limitGroups: [],
  drink: { kind: 'beer', count, volumeMl, strengthPercent: null },
  activity: null,
  people: null,
  notSure: false,
  notSureReason: null,
  removed: false,
})
/** Under 5 g, so 0 drinks. */
const sip = () => beer({ volumeMl: 100 })

type App = { checkIn?: ReturnType<typeof useCheckIn>; mealLogs?: ReturnType<typeof useMealLogs> }

// The phone keeps its check-ins and logs when the app is opened again.
const createPhone = (alcohol: OnboardingAnswers['alcohol'] = 'yes') => {
  const mealStore = createMemoryMealLogStore()
  let checkIns: MemoryCheckInStore | null = null
  let close: () => Promise<unknown> = async () => undefined
  const open = async (now: Date): Promise<App> => {
    await close()
    const { Providers, store } = setUpCheckIn({ now, records: checkIns?.records ?? [], onboarding: { alcohol } })
    checkIns = store
    const app: App = {}
    const Probe = () => {
      app.checkIn = useCheckIn()
      app.mealLogs = useMealLogs()
      return app.mealLogs?.status === 'ready' ? <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} /> : null
    }
    const view = await render(
      <Providers>
        <MealLogProvider openStore={async () => mealStore}>
          <Probe />
        </MealLogProvider>
      </Providers>,
    )
    close = async () => view.unmount()
    await screen.findByTestId('checkIn.footer.done')
    return app
  }
  const log = async (app: App, item: SnapItem) => {
    await act(async () => void (await app.mealLogs!.confirm(logDay, [item], 'photo', 'en')))
    await act(async () => undefined)
  }
  const recordOn = (day: string) => checkIns?.records.find((record) => record.day === day)
  return { open, log, recordOn, loggedDay: () => recordOn(logDay) }
}

const tapDrinks = (answer: 'none' | '1' | '3plus') => fireEvent.press(screen.getByTestId(`checkIn.drinks.answer.${answer}`))
const card = () => screen.queryByText('Alcohol yesterday')

describe.each(['yes', 'noOrRarely'] as const)('beer logged in the evening, after "%s"', (alcohol) => {
  const phoneWithLog = async (count = 1) => {
    const phone = createPhone(alcohol)
    await phone.log(await phone.open(evening), beer({ count }))
    expect(phone.loggedDay()).toMatchObject({ drinksFromLog: true })
    return phone
  }

  it('"Alcohol yesterday" shows at 08:00 with the number chosen, and not at 12:00', async () => {
    const phone = await phoneWithLog()
    await phone.open(nextMorning)
    expect(card()).toBeTruthy()
    expect(screen.getByTestId('checkIn.drinks.answer.1')).toBeSelected()
    expect(screen.getByTestId('checkIn.drinks.fromLogs')).toBeVisible()
    await phone.open(nextNoon)
    expect(card()).toBeNull()
  })

  it('left as it is, nothing changes: the card is there again at the next opening', async () => {
    const phone = await phoneWithLog()
    const before = phone.loggedDay()
    await phone.open(nextMorning)
    await phone.open(nextMorning)
    expect(card()).toBeTruthy()
    expect(phone.loggedDay()).toEqual(before)
  })

  it('"Done" without a tap is not an answer: the mark stays', async () => {
    const phone = await phoneWithLog()
    await phone.open(nextMorning)
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
    await waitFor(() => expect(phone.recordOn('2026-11-30')?.doneAt).toBeTruthy())
    expect(phone.loggedDay()).toMatchObject({ drinks: 1, drinksFromLog: true })
  })

  it('corrected to "None": another log for that day leaves it, and the card is gone at the next opening', async () => {
    const phone = await phoneWithLog()
    const app = await phone.open(nextMorning)
    await tapDrinks('none')
    await waitFor(() => expect(phone.loggedDay()?.drinks).toBe(0))
    await phone.log(app, beer())
    expect(phone.loggedDay()?.drinks).toBe(0)
    await phone.open(nextMorning)
    expect(card()).toBeNull()
  })

  it("the same number tapped: it is the person's own, so the card is gone and a later log changes nothing", async () => {
    const phone = await phoneWithLog()
    await phone.open(nextMorning)
    await tapDrinks('1')
    await waitFor(() => expect(phone.loggedDay()?.drinksFromLog).toBeUndefined())
    expect(phone.loggedDay()?.drinks).toBe(1)
    const app = await phone.open(nextMorning)
    expect(card()).toBeNull()
    await phone.log(app, beer())
    expect(phone.loggedDay()?.drinks).toBe(1)
  })

  it('"3 or more" tapped over a logged 5: it stays 5', async () => {
    const phone = await phoneWithLog(4)
    expect(phone.loggedDay()?.drinks).toBe(5)
    await phone.open(nextMorning)
    await tapDrinks('3plus')
    await waitFor(() => expect(phone.loggedDay()?.drinksFromLog).toBeUndefined())
    expect(phone.loggedDay()?.drinks).toBe(5)
  })
})

it('a drink under 5 g, then the person\'s own "None", then a beer: "None" stays', async () => {
  const phone = createPhone()
  const app = await phone.open(evening)
  await phone.log(app, sip())
  expect(phone.loggedDay()).toMatchObject({ drinks: 0, drinksFromLog: true })
  await tapDrinks('none')
  await waitFor(() => expect(phone.loggedDay()?.drinksFromLog).toBeUndefined())
  await phone.log(app, beer())
  expect(phone.loggedDay()?.drinks).toBe(0)
})

it('without that tap the beer is added, and after "Clear" the next log fills in again', async () => {
  const phone = createPhone()
  const app = await phone.open(evening)
  await phone.log(app, sip())
  await phone.log(app, beer())
  expect(phone.loggedDay()).toMatchObject({ drinks: 2, drinksFromLog: true })
  await act(async () => void (await app.checkIn!.answer(logDay, { drinks: null })))
  expect(phone.loggedDay()?.drinksFromLog).toBeUndefined()
  await phone.log(app, beer())
  expect(phone.loggedDay()).toMatchObject({ drinks: 3, drinksFromLog: true })
})

it("a number from before the update counts as the person's own: no card in the morning", async () => {
  const { Providers } = setUpCheckIn({ now: nextMorning, records: [checkInRecord(logDay, { drinks: 1 })] })
  await render(
    <Providers>
      <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
    </Providers>,
  )
  await screen.findByTestId('checkIn.footer.done')
  expect(card()).toBeNull()
})

describe('the saved score of yesterday', () => {
  setUpScoreHistoryTests()

  it('is not worked out again for the same number, and is for another one', async () => {
    await setUp({ seed: (database) => createCheckInRepository(database).saveAnswers(scoredYesterday, { drinks: 2 }, { ...options, isFromLog: true }) })
    await start({ day: scoredYesterday })
    await start()
    await db.run('UPDATE score_snapshots SET score = 1 WHERE day = ?', [scoredYesterday])
    await act(async () => void (await latest!.answer(scoredYesterday, { drinks: 2 })))
    await settle()
    expect(latest!.answersFor(scoredYesterday)?.drinksFromLog).toBeUndefined()
    expect((await rowOf(scoredYesterday)).score).toBe(1)
    expect(await list()).toEqual([])
    await act(async () => void (await latest!.answer(scoredYesterday, { drinks: 0 })))
    await settle()
    expect((await rowOf(scoredYesterday)).score).not.toBe(1)
  })
})
