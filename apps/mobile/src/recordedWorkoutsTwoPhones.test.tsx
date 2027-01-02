import { addDays } from './checkInAnswers'
import { areasOn, closeApp, createAccount, goTo, openAndSync, pastScoresOn, reviewDay, setupDay, today, typeAnswer, yesterday, type Phone } from './scoreHistoryTestHarness'
import { recordedWorkout } from './workoutsTestHarness'

// Two phones of one account that know different recorded strength days (Dr. Fatima's ruling of 2 January 2027, section 1).

jest.mock('expo-secure-store', () => ({}))
jest.setTimeout(60_000)

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(async () => {
  await closeApp()
  jest.restoreAllMocks()
})

const strengthOn = (...daysBeforeReview: number[]) => daysBeforeReview.map((back) => recordedWorkout(addDays(reviewDay, -back), 'strength', 30))

it('opened in turn, they do not change the past score back and forth', async () => {
  goTo(setupDay)
  const { addPhone } = createAccount()
  const a = await addPhone('phone A', { isConnected: true, healthApp: { steps: 6000, sleeps: true, workouts: strengthOn(0, 2, 8, 9) } })
  const b = await addPhone('phone B', { isConnected: true, healthApp: { steps: 6000, sleeps: true, workouts: strengthOn(0, 8) } })
  await typeAnswer(a, 'weight', setupDay, 74)
  goTo(yesterday)
  await openAndSync(a)
  await openAndSync(b)
  // B was the last to score the day, so its result is the one that stays.
  await openAndSync(a)
  await closeApp()
  goTo(today)
  await openAndSync(a)
  const saved = (await pastScoresOn(a))[yesterday]
  expect(await areasOn(a, yesterday)).toContain('fitness')
  const turns: Phone[] = [b, a, b, a]
  for (const phone of turns) {
    await openAndSync(phone)
    expect((await pastScoresOn(phone))[yesterday]).toEqual(saved)
  }
})

it('a second phone counts recorded strength from its own, later setup', async () => {
  goTo(setupDay)
  const { addPhone } = createAccount()
  const workouts = strengthOn(0, 2, 8, 9)
  const a = await addPhone('phone A', { isConnected: true, healthApp: { steps: 6000, sleeps: true, workouts } })
  // Saturday 28 November: its first review day is 6 December.
  const b = await addPhone('phone B', { isConnected: true, healthApp: { steps: 6000, sleeps: true, workouts }, setUpOn: new Date(2026, 10, 28, 9, 0) })
  await typeAnswer(a, 'weight', setupDay, 74)
  await openAndSync(a)
  await closeApp()
  goTo(today)
  await openAndSync(b)
  await openAndSync(b)
  expect(await areasOn(b, today)).toContain('activity')
  expect(await areasOn(b, today)).not.toContain('fitness')
  await openAndSync(a)
  expect(await areasOn(a, today)).toContain('fitness')
})
