import { router } from 'expo-router'
import { screen } from 'expo-router/testing-library'
import { act } from '@testing-library/react-native'
import { addDays } from './checkInAnswers'
import { alcoholCaution } from './consts'
import { eventually, newId, now, openPhone, settle, startApp, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { useCheckIn, useFocusOffer, useMealLogs } from './hooks'
import { emptyAnswers, emptyDrinking, emptyProfile, emptyTobacco, serializeAnswers, type DrinkingAnswers } from './onboardingAnswers'

// RF-157 (Dr. Fatima, 23 Dec 2026): the grams of logged alcohol never leave the phone, so a day on which another phone
// logged food or drink is not known here, and "An alcohol-free day" is not offered. Two phones of one account, each with
// the app's sync and a real database; the app runs on one of them.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const today = '2026-12-12'
const yesterday = addDays(today, -1)
const lunch = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' as const }
const beer = { goodGroups: [], limitGroups: [], alcoholGrams: 13, source: 'voice' as const }
type Log = typeof lunch | typeof beer

// Drinks on five days and "None" on the last two: the idea is offered, unless one of those two had a drink too.
const fiveDrinkDays: readonly (number | null)[] = [3, 3, 3, 3, 3, 0, 0]

// Our three alcohol questions, answered so that they don't block the idea (alcohol-questions-2026-12-27.md 3).
const lightDrinking: DrinkingAnswers = { days: '2', usual: '2', most: '3' }

const seen: { offer?: ReturnType<typeof useFocusOffer>; isReady?: boolean } = {}
const Probe = () => {
  seen.offer = useFocusOffer()
  const checkIn = useCheckIn()
  const meals = useMealLogs()
  seen.isReady = checkIn.status === 'ready' && meals?.status === 'ready'
  return null
}

const createAccount = () => {
  const server = createAccountServer()
  /** A phone with setup done, before its first sync. */
  const addPhone = async (drinking = lightDrinking) => {
    const phone = await openPhone({ backend: { auth: createSwitchableAuth('user-1'), rpc: server.rpc } })
    await storeHealthDecision(phone.db, { recordedAt: new Date(2026, 11, 12, 6, 0).toISOString() })
    await openOnboardingRepository(phone.db).saveState({
      currentStep: 'save',
      answers: serializeAnswers({
        ...emptyAnswers,
        alcohol: 'yes',
        drinking,
        profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175 },
        tobacco: { ...emptyTobacco, status: 'never' },
        rhythm: { ...emptyAnswers.rhythm, reviewDay: 'sat' },
      }),
      completedAt: new Date(2026, 7, 3, 9, 0).toISOString(),
      updatedAt: now.toISOString(),
    })
    return phone
  }
  return { server, addPhone }
}

const options = ({ sync }: Phone) => ({ updatedAt: now.toISOString(), newId, deviceId: sync.deviceId })
const log = (phone: Phone, day: string, food: Log) => phone.sync.foodDays.addLog(day, food, options(phone))
const answerDrinks = async (phone: Phone, answers: readonly (number | null)[], lastDay = today) => {
  for (const [index, drinks] of answers.entries()) {
    if (drinks !== null) await phone.sync.checkIns.saveAnswers(addDays(lastDay, index - answers.length + 1), { drinks }, options(phone))
  }
}

const startOn = async (phone: Phone, url: '/' | '/area/alcohol' = '/area/alcohol') => {
  await startApp(phone, url, { Probe })
  await eventually(() => {
    if (!seen.isReady || seen.offer?.isLoadingAlcoholLogs) throw new Error('still loading')
  })
  await settle()
}
const isOffered = () => seen.offer?.canOfferAlcoholFreeDay
const freeDay = 'An alcohol-free day'

const expectOffer = (isExpected: boolean) => {
  expect(isOffered()).toBe(isExpected)
  expect(screen.queryAllByText(freeDay, { exact: false }).length > 0).toBe(isExpected)
}

describe('a day on which another phone logged food or drink', () => {
  it.each([
    ['test 1: "None" and then a beer', beer, false],
    ['test 2: the same, then lunch logged here', beer, true],
    ['test 3: only lunch', lunch, false],
  ])('%s: no offer on the other phone', async (_name, food, logsHere) => {
    const { addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, fiveDrinkDays)
    await log(phoneA, yesterday, food)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    if (logsHere) await log(phoneB, yesterday, lunch)
    await startOn(phoneB)
    expectOffer(false)
  })

  it('test 1: the focus page shows the note', async () => {
    const { addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, fiveDrinkDays)
    await log(phoneA, yesterday, beer)
    await phoneA.sync.focus.saveFocus({ weekStart: '2026-12-10', pillar: 'alcohol', action: alcoholCaution.freeDayIdeaId, progressDays: 0, dismissedPillars: [] }, options(phoneA))
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await startOn(phoneB, '/')
    await act(async () => router.push('/focus'))
    await eventually(() => screen.getByTestId('focus.detail.alcoholCaution'))
  })

  it('test 4: a new phone after a full sync', async () => {
    const { addPhone } = createAccount()
    const phoneA = await addPhone()
    await answerDrinks(phoneA, fiveDrinkDays)
    await log(phoneA, yesterday, beer)
    await phoneA.sync.syncNow()
    const phoneB = await addPhone()
    await phoneB.sync.syncNow()
    await startOn(phoneB)
    expectOffer(false)
  })

  it.each([
    ['first', 0],
    ['second', 1],
  ] as const)('test 5: both log the same day offline: no offer on the phone that sends %s', async (_name, index) => {
    const { addPhone } = createAccount()
    const phones = [await addPhone(), await addPhone()] as const
    const [first, second] = phones
    await answerDrinks(first, fiveDrinkDays)
    await first.sync.syncNow()
    await second.sync.syncNow()
    await log(first, yesterday, index === 0 ? lunch : beer)
    await log(second, yesterday, index === 0 ? beer : lunch)
    await first.sync.syncNow()
    await second.sync.syncNow()
    await first.sync.syncNow()
    for (const phone of phones) expect(await phone.sync.foodDays.loadDay(yesterday)).toMatchObject({ loggedOnOtherPhone: true, logCount: 1 })
    await startOn(phones[index])
    expectOffer(false)
  })

  it('test 7: the pull stops before the check-ins', async () => {
    const { server, addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, fiveDrinkDays)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await log(phoneA, yesterday, beer)
    await phoneA.sync.syncNow()
    server.cutOff('sync_pull:checkins')
    let isDone = false
    void phoneB.sync.syncNow().finally(() => {
      isDone = true
    })
    // The pull waits between its tries.
    await eventually(() => {
      jest.advanceTimersByTime(500)
      if (!isDone) throw new Error('still pulling')
    })
    expect(server.calls.at(-1)).toBe('sync_pull:checkins')
    await startOn(phoneB)
    expectOffer(false)
  })

  it('test 8: an answer above 0 on such a day counts as drinks', async () => {
    const { addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, fiveDrinkDays)
    await log(phoneA, addDays(today, -3), beer)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await startOn(phoneB)
    expectOffer(true)
  })

  it('so does alcohol logged here', async () => {
    const { addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, [3, 3, 3, 3, 0, 0, 0])
    await log(phoneA, yesterday, lunch)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await log(phoneB, yesterday, beer)
    await startOn(phoneB)
    expectOffer(true)
  })

  it.each<[string, number | null]>([
    ['"None"', 0],
    ['no answer', null],
  ])('today with %s blocks the offer too: the window does not move to yesterday', async (_name, drinksToday) => {
    const { addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    // Seven known days before today, so a window that ends yesterday would offer it.
    await answerDrinks(phoneA, [3, 3, 3, 3, 3, 0, 0, drinksToday])
    await log(phoneA, today, lunch)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await startOn(phoneB)
    expectOffer(false)
  })
})

it('test 6: a full pull keeps the marks, and marks own days too once another phone uses the account', async () => {
  const { addPhone } = createAccount()
  const [phoneA, phoneB] = [await addPhone(), await addPhone()]
  await log(phoneA, yesterday, beer)
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  await log(phoneB, yesterday, lunch)
  await log(phoneB, today, lunch)
  await phoneB.sync.syncNow()
  await phoneB.db.run("DELETE FROM sync_state WHERE key LIKE 'cursor.%'")
  await phoneB.sync.syncNow()
  expect(await phoneB.sync.foodDays.listDays(yesterday, today)).toMatchObject([
    { day: yesterday, loggedOnOtherPhone: true, logCount: 1 },
    // RF-267: with another phone on the account, a day from the server can hold both phones' meals under one name.
    { day: today, loggedOnOtherPhone: true, logCount: 1 },
  ])
})

it('test 10: no mark is left after "Delete my health information"', async () => {
  const { server, addPhone } = createAccount()
  const [phoneA, phoneB] = [await addPhone(), await addPhone()]
  await log(phoneA, yesterday, beer)
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  expect(await phoneB.sync.foodDays.loadDay(yesterday)).toMatchObject({ loggedOnOtherPhone: true })
  server.eraseFromAnotherPhone('2026-12-12T09:59:00.000Z')
  await phoneB.sync.syncNow()
  expect(await phoneB.db.getAll('SELECT * FROM food_days')).toEqual([])
  await log(phoneB, yesterday, lunch)
  expect(await phoneB.sync.foodDays.loadDay(yesterday)).toMatchObject({ loggedOnOtherPhone: false })
})

it('test 11: the mark never reaches the server', async () => {
  const { server, addPhone } = createAccount()
  const [phoneA, phoneB] = [await addPhone(), await addPhone()]
  await log(phoneA, yesterday, beer)
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  await log(phoneB, yesterday, lunch)
  await phoneB.sync.syncNow()
  const [row] = server.rows('food_days')
  expect(Object.keys(row ?? {}).sort()).toEqual(['day', 'deleted', 'device_id', 'good_groups', 'id', 'limit_groups', 'source', 'updated_at'])
})

describe('the days are known', () => {
  it('test 9: one phone only, also after its own logs come back from the server', async () => {
    const { server, addPhone } = createAccount()
    const phone = await addPhone()
    await answerDrinks(phone, fiveDrinkDays)
    await log(phone, yesterday, lunch)
    await phone.sync.syncNow()
    expect(server.rows('food_days')).toHaveLength(1)
    await phone.sync.syncNow()
    await log(phone, yesterday, lunch)
    await phone.sync.syncNow()
    await phone.db.run("DELETE FROM sync_state WHERE key LIKE 'cursor.%'")
    await phone.sync.syncNow()
    expect(await phone.sync.foodDays.loadDay(yesterday)).toMatchObject({ loggedOnOtherPhone: false, logCount: 2 })
    await startOn(phone)
    expectOffer(true)
  })

  it('"Yes" from before our three alcohol questions: not offered until they are answered (Dr. Fatima)', async () => {
    const { addPhone } = createAccount()
    const phone = await addPhone(emptyDrinking)
    await answerDrinks(phone, fiveDrinkDays)
    await phone.sync.syncNow()
    await startOn(phone)
    expect(seen.offer?.drinksAlcohol).toBe(true)
    expectOffer(false)
  })

  it('no meal on the other phone: the idea is offered on both', async () => {
    const { addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, fiveDrinkDays)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await startOn(phoneB)
    expectOffer(true)
  })

  it('today has no answer and no meal: the window still ends yesterday', async () => {
    const { addPhone } = createAccount()
    const phone = await addPhone()
    await answerDrinks(phone, [3, 3, 3, 3, 3, 0, 0], yesterday)
    await phone.sync.syncNow()
    await startOn(phone)
    expectOffer(true)
  })

  it('RF-267: signed in, but the account was never downloaded to the end: not offered (Hirao)', async () => {
    const { addPhone } = createAccount()
    const phone = await addPhone()
    await answerDrinks(phone, fiveDrinkDays)
    await startOn(phone)
    expectOffer(false)
  })
})

it('the idea goes when the other phone\'s meal arrives while it is on screen', async () => {
  const { addPhone } = createAccount()
  const [phoneA, phoneB] = [await addPhone(), await addPhone()]
  await answerDrinks(phoneA, fiveDrinkDays)
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  await startOn(phoneB)
  expectOffer(true)
  await log(phoneA, yesterday, beer)
  await phoneA.sync.syncNow()
  await act(async () => {
    await phoneB.sync.syncNow()
  })
  await settle()
  expectOffer(false)
})

// RF-267 (Dr. Fatima, 31 Dec 2026).
describe('the other phone may know more than this one', () => {
  const twoSyncedPhones = async () => {
    const { server, addPhone } = createAccount()
    const [phoneA, phoneB] = [await addPhone(), await addPhone()]
    await answerDrinks(phoneA, fiveDrinkDays)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    return { server, phoneA, phoneB }
  }
  const openAgain = async (phone: Phone, isOnline: boolean) => {
    phone.sync.scheduler.pause()
    await act(async () => phone.sync.request('foreground'))
    if (isOnline) await act(async () => {
      phone.sync.scheduler.resume()
      await phone.sync.scheduler.settled()
    })
  }

  it('opened, and not synced since: no offer; offered again the next time the page opens after the sync', async () => {
    const { phoneB } = await twoSyncedPhones()
    await openAgain(phoneB, false)
    await startOn(phoneB)
    expectOffer(false)
    await openAgain(phoneB, true)
    await settle()
    expectOffer(false)
    await act(async () => router.replace('/'))
    await act(async () => router.push('/area/alcohol'))
    await settle()
    await eventually(() => {
      if (screen.queryAllByText(freeDay, { exact: false }).length === 0) throw new Error('not offered yet')
    })
  })

  it('both log one day, and this phone sends first: no offer after its next sync', async () => {
    const { phoneA, phoneB } = await twoSyncedPhones()
    // A's meal has no alcohol. B's beer goes up first, then A's meal is written over it with A's name.
    await log(phoneB, yesterday, beer)
    await phoneB.sync.syncNow()
    await log(phoneA, yesterday, lunch)
    await phoneA.sync.syncNow()
    expect(await phoneA.sync.foodDays.loadDay(yesterday)).toMatchObject({ loggedOnOtherPhone: true })
    await startOn(phoneA)
    expectOffer(false)
  })

  it('one phone, offline and opened again: offered as before', async () => {
    const { server, addPhone } = createAccount()
    const phone = await addPhone()
    await answerDrinks(phone, fiveDrinkDays)
    await phone.sync.syncNow()
    server.cutOff('health_erase_status')
    await openAgain(phone, false)
    await startOn(phone)
    expectOffer(true)
  })
})
