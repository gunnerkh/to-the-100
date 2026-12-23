import { eraseHealthData } from '@tothe100/platform-storage'
import { act, screen } from 'expo-router/testing-library'
import type { CheckInStore } from './checkInStore'
import { addDays } from './checkInAnswers'
import { eventually, newId, now, openPhone, settle, startApp, type AppOptions, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { OnboardingStore } from './onboardingStore'
import { createFakeHealthAdapter } from './onboardingTestHarness'

// RF-134 on the screens: signing in on a new phone when the account once ran "Delete my health information". Home reads
// Health again under the import limit and rebuilds the last 7 days. The sync part is sync/healthEraseTakeOver.test.ts.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const today = '2026-12-12'
const erasedAt = new Date(2026, 11, 2, 12, 0).toISOString()
const lastSevenDays = [-7, -6, -5, -4, -3, -2, -1].map((back) => addDays(today, back))

const answers: OnboardingAnswers = {
  ...emptyAnswers,
  reasons: ['grandchildren'],
  healthConnection: 'connected',
  alcohol: 'yes',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}

// More steps up to the erase day than after it: a score whose last 7 days still reach the old days is higher in Activity.
const stepsAdapter = () => {
  const adapter = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  adapter.readDailySteps = async (range) => range.dateKeys.map((date) => ({ date, steps: date <= '2026-12-02' ? 12_000 : 5_000 }))
  return adapter
}

const openSignedOutPhone = async (options: { completedAt: string; onboarding?: Partial<OnboardingAnswers> }) => {
  const auth = createSwitchableAuth()
  const server = createAccountServer({ erasedAt })
  const phone = await openPhone({ backend: { auth, rpc: server.rpc }, healthAdapter: stepsAdapter() })
  await storeHealthDecision(phone.db)
  await openOnboardingRepository(phone.db).saveState({
    currentStep: 'save',
    answers: serializeAnswers({ ...answers, ...options.onboarding }),
    completedAt: options.completedAt,
    updatedAt: now.toISOString(),
  })
  return { phone, auth, server }
}

const enteredDays = () => Array.from({ length: 20 }, (_, index) => addDays(today, index - 20))

const saveCheckIns = async ({ sync }: Phone, days: readonly string[]) => {
  for (const day of days) {
    await sync.checkIns.saveAnswers(day, { mood: 4, drinks: 0, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }, { updatedAt: now.toISOString(), newId })
  }
}

const activityByDay = async ({ sync }: Phone) =>
  new Map((await sync.scoreSnapshots.listScoreSnapshots('2026-11-01', today)).map((row) => [row.day, row.pillarFractions.activity ?? null]))

const storedOnboarding = async ({ db }: Phone) => parseAnswers((await openOnboardingRepository(db).loadState())?.answers)

const startHome = async (phone: Phone, options?: AppOptions) => {
  await startApp(phone, '/', options)
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
}

afterEach(() => jest.restoreAllMocks())

it('9: ten days after the delete: older scores go, the last 7 days are rebuilt without steps from before it, entries stay', async () => {
  const { phone, auth, server } = await openSignedOutPhone({ completedAt: new Date(2026, 10, 20, 9, 0).toISOString() })
  const entered = enteredDays()
  await saveCheckIns(phone, entered)
  // An older score, as the app saved it back then.
  await phone.sync.scoreSnapshots.saveScoreSnapshot(
    '2026-12-04',
    { score: 70, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 1 } },
    { updatedAt: now.toISOString(), newId },
  )
  await startHome(phone)
  await eventually(async () => expect([...(await activityByDay(phone)).keys()]).toEqual(['2026-12-04', ...lastSevenDays, today]))
  const before = await activityByDay(phone)

  auth.signIn('user-1')
  await act(async () => {
    await phone.sync.syncNow()
  })
  await settle()
  // The old day stays without a score: not zero, no row at all.
  await eventually(async () => expect([...(await activityByDay(phone)).keys()]).toEqual([...lastSevenDays, today]))
  await settle()
  const after = await activityByDay(phone)
  // Every rebuilt day counts only steps from after the delete, or has too few of them for Activity.
  const fromNewSteps = after.get(today) ?? 0
  expect(fromNewSteps).toBeGreaterThan(0)
  expect(before.get('2026-12-06')).toBeGreaterThan(fromNewSteps)
  expect([...after.values()].filter((activity) => activity !== null && activity !== fromNewSteps)).toEqual([])

  await act(async () => {
    await phone.sync.syncNow()
  })
  expect(server.days('checkins')).toEqual(entered)
  expect(server.days('score_snapshots')).toEqual([...lastSevenDays, today])
  expect(screen.getByTestId('home.today')).toBeTruthy()
})

it('8: a score being saved during the takeover is not stored from the old Health data', async () => {
  const { phone, auth, server } = await openSignedOutPhone({ completedAt: new Date(2026, 10, 20, 9, 0).toISOString() })
  const entered = enteredDays()
  await saveCheckIns(phone, entered)
  const { saveScoreSnapshot } = phone.sync.scoreSnapshots
  const outcomes: { day: string; activity: number | undefined; outcome: string }[] = []
  let isSignedIn = false
  jest.spyOn(phone.sync.scoreSnapshots, 'saveScoreSnapshot').mockImplementation(async (day, input, options) => {
    if (!isSignedIn) {
      isSignedIn = true
      auth.signIn('user-1')
      await phone.sync.syncNow()
    }
    const outcome = await saveScoreSnapshot(day, input, options)
    outcomes.push({ day, activity: input.pillarFractions.activity, outcome })
    return outcome
  })
  await startHome(phone)
  await eventually(async () => expect((await activityByDay(phone)).size).toBe(8))
  await settle()
  const rows = await activityByDay(phone)
  const fromNewSteps = rows.get(today) ?? 0
  const fromOldSteps = outcomes.filter(({ activity }) => activity !== undefined && activity > fromNewSteps)
  expect(fromOldSteps.length).toBeGreaterThan(0)
  expect(fromOldSteps.filter(({ outcome }) => outcome !== 'unchanged')).toEqual([])
  expect([...rows.keys()]).toEqual([...lastSevenDays, today])
  expect([...rows.values()].filter((activity) => activity !== null && activity !== fromNewSteps)).toEqual([])
  expect(server.receivedDays('checkins')).toEqual(entered)
})

describe("screen 8's mood and drinks, written on day 1", () => {
  const dayOne = { completedAt: new Date(2026, 11, 12, 9, 30).toISOString(), onboarding: { checkIn: { mood: 4 as const, drinksToday: 0 as const } } }
  // Runs `during` once, just before or after the first check-in save reaches the database.
  const around = (during: () => Promise<unknown>, when: 'before' | 'after') => {
    let hasRun = false
    return (store: CheckInStore): CheckInStore => ({
      ...store,
      saveAnswers: async (...save) => {
        if (hasRun) return store.saveAnswers(...save)
        hasRun = true
        if (when === 'before') await during()
        await store.saveAnswers(...save)
        if (when === 'after') await during()
      },
    })
  }
  const dayOneRecord = async ({ sync }: Phone) => sync.checkIns.loadDay(today)

  it('a delete just before the save: they are not written', async () => {
    const { phone } = await openSignedOutPhone(dayOne)
    await startHome(phone, { wrapCheckInStore: around(() => phone.sync.deleteHealthData(), 'before') })
    expect((await dayOneRecord(phone))?.mood ?? null).toBeNull()
    expect((await storedOnboarding(phone)).checkIn).toEqual({ mood: null, drinksToday: null })
  })

  it('a delete just after the save: clearing the copy does not write the deleted answers back', async () => {
    const { phone } = await openSignedOutPhone(dayOne)
    // The erase alone, before any screen has heard of it.
    const erase = () => eraseHealthData(phone.db, { at: now.toISOString(), serverErasePending: false })
    await startHome(phone, { wrapCheckInStore: around(erase, 'after') })
    expect(await storedOnboarding(phone)).toMatchObject({ reasons: [], alcohol: null, baseline: emptyBaseline })
    expect(await dayOneRecord(phone)).toBeNull()
  })

  it('an erase taken over just before the save: they are written once the answers are read again, not lost', async () => {
    const { phone, auth } = await openSignedOutPhone(dayOne)
    const signIn = async () => {
      auth.signIn('user-1')
      await phone.sync.syncNow()
    }
    // The onboarding answers are read again late, so the check-in's own reload still has the ones from before.
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    let loads = 0
    const lateReload = (store: OnboardingStore): OnboardingStore => ({
      ...store,
      load: async () => {
        loads += 1
        if (loads > 1) await released
        return store.load()
      },
    })
    await startHome(phone, { wrapCheckInStore: around(signIn, 'before'), wrapOnboardingStore: lateReload })
    expect(loads).toBeGreaterThan(1)
    expect(await dayOneRecord(phone)).toBeNull()
    release()
    await settle()
    await eventually(async () => expect(await dayOneRecord(phone)).toMatchObject({ mood: 4, drinks: 0 }))
    await eventually(async () => expect((await storedOnboarding(phone)).checkIn).toEqual({ mood: null, drinksToday: null }))
  })
})
