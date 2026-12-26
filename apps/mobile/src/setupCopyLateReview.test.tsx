import { act, screen } from 'expo-router/testing-library'
import { addDays } from './checkInAnswers'
import { eventually, newId, now, openPhone, settle, startApp } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { useCheckIn } from './hooks'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, serializeAnswers } from './onboardingAnswers'

// RF-210 (Hirao's review of R3 part 1): the copy moves the setup weight and close people to the review's answers. The
// screens read the two separately, so the review may still be loading when the setup answers are already read without them.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const today = '2026-12-12'

it('when the review answers load late after the copy, the score and its row end up as before', async () => {
  const auth = createSwitchableAuth()
  const server = createAccountServer()
  const phone = await openPhone({ backend: { auth, rpc: server.rpc } })
  await storeHealthDecision(phone.db)
  await openOnboardingRepository(phone.db).saveState({
    currentStep: 'save',
    answers: serializeAnswers({
      ...emptyAnswers,
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
      tobacco: { ...emptyTobacco, status: 'never' },
      alcohol: 'yes',
      healthConnection: 'connected',
    }),
    completedAt: new Date(2026, 11, 1, 9, 0).toISOString(),
    updatedAt: now.toISOString(),
  })
  for (let back = 0; back < 10; back += 1) {
    await phone.sync.checkIns.saveAnswers(addDays(today, -back), { mood: 4, drinks: 0, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }, { updatedAt: now.toISOString(), newId })
  }

  let release: () => void = () => undefined
  let held: Promise<void> | null = null
  const measured: (readonly string[])[] = []
  const Probe = () => {
    const { score } = useCheckIn()
    if (score.status === 'ready') measured.push(score.result.pillars.filter((pillar) => pillar.measured).map(({ id }) => id))
    return null
  }
  await startApp(phone, '/', {
    Probe,
    wrapWeeklyReviewStore: (store) => ({
      ...store,
      load: async (day) => {
        if (held) await held
        return store.load(day)
      },
    }),
  })
  await eventually(() => screen.getByTestId('home.today'))
  const storedRow = async () => (await phone.sync.scoreSnapshots.listScoreSnapshots(today, today))[0]
  await eventually(async () => expect((await storedRow())?.pillarFractions).toMatchObject({ body: expect.any(Number), familyFriends: expect.any(Number) }))
  await settle()
  const before = await storedRow()
  const measuredBefore = measured.at(-1)

  held = new Promise((resolve) => (release = resolve))
  auth.signIn('user-1')
  await act(async () => {
    await phone.sync.syncNow()
  })
  await settle()
  expect(await phone.sync.periodicAnswers.listAnswers('2026-01-01')).toHaveLength(2)
  // The moment in between is real: without it this test would check nothing.
  expect(measured.at(-1)).not.toContain('body')

  held = null
  release()
  await settle()
  await eventually(async () => expect((await storedRow())?.pillarFractions).toEqual(before?.pillarFractions))
  expect((await storedRow())?.score).toBe(before?.score)
  expect(measured.at(-1)).toEqual(measuredBefore)
})
