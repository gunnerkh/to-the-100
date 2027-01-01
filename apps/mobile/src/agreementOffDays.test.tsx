import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createCheckInRepository, createPeriodicAnswersRepository, eraseHealthData, type SqlDatabase } from '@tothe100/platform-storage'
import { newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { CheckInSheet, NotSavedToastHost } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useOnboarding, type CheckInContextValue } from './hooks'
import { notSavedToast } from './notSavedToast'
import { emptyAnswers, emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { openTestDatabase } from './sync/testDatabase'
import { purposeAnswer } from './weeklyReview'

// RF-250, part 5, on the app's own stores and database: health information off for some days, then on again; everything deleted
// on another phone while the check-in is open; a restart in between.

const at = (day: number, hour = 15) => new Date(2026, 11, day, hour, 0)
const keyOf = (day: number) => `2026-12-${String(day).padStart(2, '0')}`
const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'yes' as const,
  profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
})

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 40)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}

// One day on this phone: a start of the app at 15:00, on the same database.
const startOn = async (day: number, { db, withSheet = false, ...setup }: AreasToAddSetup & { db?: SqlDatabase; withSheet?: boolean } = {}) => {
  const app = await setUpAreasToAdd({ now: at(day), onboarding, storesScores: true, restartOn: db, ...setup })
  const mounted: { checkIn?: CheckInContextValue; onboarding?: ReturnType<typeof useOnboarding> } = {}
  const seen = {
    get checkIn() {
      if (!mounted.checkIn) throw new Error('The check-in is not mounted yet')
      return mounted.checkIn
    },
    get onboarding() {
      if (!mounted.onboarding) throw new Error('The onboarding is not mounted yet')
      return mounted.onboarding
    },
  }
  const Probe = () => {
    mounted.checkIn = useCheckIn()
    mounted.onboarding = useOnboarding()
    return null
  }
  await render(
    <app.Providers>
      <Probe />
      {withSheet ? <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} /> : null}
      <NotSavedToastHost />
    </app.Providers>,
  )
  await settle()
  const answer = async (change: Parameters<CheckInContextValue['answer']>[1]) => {
    let outcome: unknown
    await act(async () => void (outcome = await seen.checkIn.answer(keyOf(day), change).catch(() => 'refused')))
    await settle()
    return outcome
  }
  const scoredDays = async () => (await app.scoreRepository.listScoreSnapshots('2026-11-01', '2026-12-31')).map((row) => row.day)
  const moodIsMeasured = () => seen.checkIn.score.status === 'ready' && seen.checkIn.score.result.pillars.some(({ id, measured }) => id === 'mood' && measured)
  const decide = (granted: boolean, hour: number) => storeHealthDecision(app.db, { granted, recordedAt: at(day, hour).toISOString() })
  return { ...app, seen, answer, scoredDays, moodIsMeasured, decide, end: () => screen.unmount() }
}

// Enough from before for a score, also without the alcohol answers of two days. None of those days has one.
const withDaysBefore = async (db: SqlDatabase) => {
  await createPeriodicAnswersRepository(db).saveAnswer(purposeAnswer([4, 4], '2026-11-29'), { updatedAt: '2026-11-29T10:00:00.000Z', newId: newTestId })
  for (let day = 20; day <= 30; day += 1) {
    await createCheckInRepository(db).saveAnswers(`2026-11-${day}`, { ...mood, drinks: 0 }, { updatedAt: '2026-11-30T10:00:00.000Z', newId: newTestId })
  }
}
const mood = { mood: 4, goodGroups: ['vegetables' as const, 'fruit' as const], limitAnswer: false }

it.each([
  ['after a restart', true],
  ['in the same run of the app', false],
])('off for two days, then a "yes" %s: the answers are used and wait to be sent, and no past day gets a score', async (_name, isRestarted) => {
  const first = await startOn(1, { seed: withDaysBefore })
  await first.answer(mood)
  expect(await first.scoredDays()).toEqual([keyOf(1)])
  const [before] = await first.scoreRepository.listScoreSnapshots(keyOf(1), keyOf(1))
  await first.decide(false, 16)
  await first.end()

  for (const day of [2, 3]) {
    const off = await startOn(day, { db: first.db })
    expect(off.seen.checkIn.score.status).toBe('noConsent')
    expect(await off.answer(mood)).toBe(true)
    expect(await off.answer({ drinks: 1 })).toBe('refused')
    expect(await off.scoredDays()).toEqual([keyOf(1)])
    await off.end()
  }

  let last = await startOn(4, { db: first.db })
  expect(await last.scoredDays()).toEqual([keyOf(1)])
  if (isRestarted) {
    await last.decide(true, 14)
    await last.end()
    last = await startOn(4, { db: first.db })
  } else {
    await act(async () => void (await last.seen.onboarding.recordHealthConsent(true, 'en')))
    await settle()
  }
  expect(last.moodIsMeasured()).toBe(true)
  expect(await last.scoredDays()).toEqual([keyOf(1), keyOf(4)])
  expect(before?.score).toEqual(expect.any(Number))
  expect((await last.scoreRepository.listScoreSnapshots(keyOf(1), keyOf(1)))[0]?.score).toBe(before?.score)
  expect((await last.checkIns.listDays(keyOf(2), keyOf(3))).map(({ mood: value, drinks }) => [value, drinks])).toEqual([[4, null], [4, null]])
  const waiting = (await last.queued()).filter((table) => table === 'checkins')
  expect(waiting.length).toBeGreaterThanOrEqual(2)
  // A later start on the same day adds none either.
  await last.end()
  const again = await startOn(4, { db: first.db })
  expect(await again.scoredDays()).toEqual([keyOf(1), keyOf(4)])
})

it('a refused alcohol answer isn\'t saved later by itself: not after a restart, not after a "yes"', async () => {
  const app = await startOn(1)
  await app.decide(false, 14)
  expect(await app.answer({ drinks: 2 })).toBe('refused')
  await app.decide(true, 15)
  await app.end()
  const again = await startOn(1, { db: app.db })
  expect(again.seen.checkIn.answersFor(keyOf(1))?.drinks ?? null).toBeNull()
  expect(await again.checkIns.loadDay(keyOf(1))).toBeNull()
})

describe('all health information deleted on another phone, with its "no", while the check-in is open', () => {
  const openAndDelete = async () => {
    const app = await startOn(1, { withSheet: true })
    await press('checkIn.mood.answer.2')
    await eraseHealthData(app.db, { at: at(1, 14).toISOString(), serverErasePending: false })
    await app.decide(false, 14)
    return { app, count: notSavedToast.count() }
  }

  it('alcohol is refused with the reason, and the deleted mood does not come back with it', async () => {
    const { app } = await openAndDelete()
    await press('checkIn.drinks.answer.1')
    expect(screen.getByTestId('notSaved.line')).toBeOnTheScreen()
    expect(screen.queryByTestId('checkIn.footer.saveError')).toBeNull()
    expect(await app.checkIns.loadDay(keyOf(1))).toBeNull()
  })

  it('a new mood is saved on this phone, and only that', async () => {
    const { app, count } = await openAndDelete()
    await press('checkIn.mood.answer.4')
    expect(await app.checkIns.loadDay(keyOf(1))).toMatchObject({ mood: 4, drinks: null })
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
    expect(notSavedToast.count()).toBe(count)
    expect(await app.scoredDays()).toEqual([])
  })
})
