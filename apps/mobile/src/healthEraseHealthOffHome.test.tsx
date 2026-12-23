import { createHealthEraseStore } from '@tothe100/platform-storage'
import { act, screen } from 'expo-router/testing-library'
import { addDays } from './checkInAnswers'
import { eventually, newId, now, openPhone, restartApp, settle, startApp, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, parseAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { reviewWeekFor } from './weeklyReview'

// RF-161 and RF-152 on the screens: the app is open on phone B while the person changes the country, deletes, or says
// "yes" again on phone A. The sync part is sync/healthEraseHealthOff.test.ts.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const today = '2026-12-12'
const at = (hour: number) => new Date(2026, 11, 12, hour, 0).toISOString()
const options = { updatedAt: now.toISOString(), newId }
const healthTables = ['checkins', 'weekly_answers', 'focus', 'focus_days', 'tobacco', 'score_snapshots'] as const

// A smoker with a focus, check-ins and a saved review, whose phone is synced; Health is connected.
const openSyncedPhone = async () => {
  const server = createAccountServer()
  const healthAdapter = createFakeHealthAdapter()
  const phone = await openPhone({ backend: { auth: createSwitchableAuth('user-1'), rpc: server.rpc }, healthAdapter })
  await storeHealthDecision(phone.db, { recordedAt: at(6) })
  await openOnboardingRepository(phone.db).saveState({
    currentStep: 'save',
    answers: serializeAnswers({
      ...emptyAnswers,
      reasons: ['family'],
      healthConnection: 'connected',
      alcohol: 'yes',
      mainFocus: 'eating',
      focusPillar: 'body',
      focusAction: 'body.halfPlateVegetables',
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
      tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10, smokeAtHome: false },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
    }),
    completedAt: new Date(2026, 11, 8, 9, 0).toISOString(),
    updatedAt: now.toISOString(),
  })
  for (const back of [-3, -2, -1]) await phone.sync.checkIns.saveAnswers(addDays(today, back), { mood: 4, drinks: 0 }, options)
  await phone.sync.weeklyAnswers.saveAnswers(reviewWeekFor(today).weekStart, { strengthDays: 3 }, options)
  await phone.sync.focusDays.insertFocusDays(
    [{ weekStart: '2026-12-08', day: '2026-12-09', action: 'body.halfPlateVegetables', source: 'tap', markedOn: '2026-12-09' }],
    options,
  )
  await phone.sync.scoreSnapshots.saveScoreSnapshot(
    '2026-12-04',
    { score: 70, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 1 } },
    options,
  )
  await startApp(phone, '/')
  await eventually(() => screen.getByTestId('home.today'))
  await sync(phone)
  await sync(phone)
  return { phone, server, healthAdapter }
}

const sync = async (phone: Phone) => {
  await act(async () => {
    await phone.sync.syncNow()
  })
  await settle()
}

const rowsHere = async ({ db }: Phone) => {
  const counts: Record<string, number> = {}
  for (const table of healthTables) counts[table] = (await db.getFirst<{ rows: number }>(`SELECT count(*) AS rows FROM ${table} WHERE deleted = 0`))?.rows ?? 0
  return counts
}
const onboardingHere = async ({ db }: Phone) => parseAnswers((await openOnboardingRepository(db).loadState())?.answers)
const nothing = Object.fromEntries(healthTables.map((table) => [table, 0]))
const forgetCalls = (healthAdapter: ReturnType<typeof createFakeHealthAdapter>) =>
  Object.values(healthAdapter).forEach((method) => typeof method === 'function' && jest.mocked(method).mockClear())

it('paused here, and a delete on another phone: every screen lets go of the old answers and writes nothing back; Health is not read', async () => {
  const { phone, server, healthAdapter } = await openSyncedPhone()
  server.moveOnAnotherPhone('eu')
  await sync(phone)
  expect(await openOnboardingRepository(phone.db).hasHealthConsent()).toBe(false)
  const before = await rowsHere(phone)
  expect(Object.entries(before).filter(([, rows]) => rows === 0)).toEqual([])

  forgetCalls(healthAdapter)
  server.calls.length = 0
  server.eraseFromAnotherPhone(at(9))
  await sync(phone)
  await settle()
  const expectEmpty = async () => {
    expect(await rowsHere(phone)).toEqual(nothing)
    expect(await onboardingHere(phone)).toMatchObject({ reasons: [], alcohol: null, mainFocus: null, focusAction: null, tobacco: { status: null }, baseline: emptyBaseline })
    expect(await openOnboardingRepository(phone.db).hasHealthConsent()).toBe(false)
  }
  await expectEmpty()

  await act(async () => restartApp())
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
  await sync(phone)
  await expectEmpty()
  expect(server.calls.filter((name) => name.startsWith('sync_') && !/:(user_settings|consents)$/.test(name))).toEqual([])
  expect(healthAdapter.readDailySteps).not.toHaveBeenCalled()
  expect(healthAdapter.readSleepSegments).not.toHaveBeenCalled()
  expect(healthAdapter.requestPermissions).not.toHaveBeenCalled()
  expect((await createHealthEraseStore(phone.db, newId).getState()).healthEpoch).toBe(1)
})

it('RF-152, 3: a "yes" on another phone turns health on here, and never opens the Apple Health or Health Connect question', async () => {
  const { phone, server, healthAdapter } = await openSyncedPhone()
  expect(await healthAdapter.getPermissionStatus()).toMatchObject({ state: 'deniedOrUnknown', canRequest: true })
  server.answerOnAnotherPhone(false, at(7))
  await sync(phone)
  await sync(phone)
  expect(await openOnboardingRepository(phone.db).hasHealthConsent()).toBe(false)
  server.answerOnAnotherPhone(true, at(8))
  await sync(phone)
  await sync(phone)
  expect(await openOnboardingRepository(phone.db).hasHealthConsent()).toBe(true)
  await act(async () => restartApp())
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
  expect(healthAdapter.requestPermissions).not.toHaveBeenCalled()
})
