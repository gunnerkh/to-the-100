import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { CheckInSheet, HomeScreen } from './components'
import { useCheckIn, useOnboarding } from './hooks'
import { emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { onboardingCheckInDay, onboardingCheckInPatch, onboardingCheckInStep, type OnboardingCheckInInput } from './onboardingCheckIn'

// MF-15, onboarding T9: screen 8's mood and drinks are day 1's check-in answers (daily check-in 4.2).

const screen8 = (checkIn: OnboardingAnswers['checkIn'], extra: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({
  ...emptyAnswers,
  alcohol: 'yes',
  checkIn,
  ...extra,
})

const copyOf = (repository: { state: { answers: string } | null }) => JSON.parse(repository.state?.answers ?? '{}').checkIn

describe('onboardingCheckInDay', () => {
  it('uses the check-in day onboarding finished on, which starts at 04:00', () => {
    expect(onboardingCheckInDay({ completedAt: new Date(2026, 11, 1, 2, 30).toISOString(), now: new Date(2026, 11, 1, 3, 0) })).toBe('2026-11-30')
    expect(onboardingCheckInDay({ completedAt: new Date(2026, 11, 1, 4, 0).toISOString(), now: new Date(2026, 11, 1, 4, 5) })).toBe('2026-12-01')
  })
})

describe('onboardingCheckInPatch', () => {
  it('fills mood and drinks for a drinker with consent', () => {
    expect(onboardingCheckInPatch({ answers: screen8({ mood: 5, drinksToday: 0 }), healthConsent: 'granted' }, null)).toEqual({ mood: 5, drinks: 0 })
  })

  it('records nothing without the health-data consent (T8), and no drinks for a non-drinker', () => {
    expect(onboardingCheckInPatch({ answers: screen8({ mood: 5, drinksToday: 1 }), healthConsent: 'declined' }, null)).toEqual({})
    expect(onboardingCheckInPatch({ answers: screen8({ mood: 5, drinksToday: 1 }), healthConsent: null }, null)).toEqual({})
    const nonDrinker = screen8({ mood: 3, drinksToday: 2 }, { alcohol: 'noOrRarely' })
    expect(onboardingCheckInPatch({ answers: nonDrinker, healthConsent: 'granted' }, null)).toEqual({ mood: 3 })
  })
})

describe('onboardingCheckInStep', () => {
  const now = new Date(2026, 10, 30, 15, 0)
  const input = (completedAt: Date, extra: Partial<OnboardingCheckInInput> = {}): OnboardingCheckInInput => ({
    answers: screen8({ mood: 4, drinksToday: 0 }),
    healthConsent: 'granted',
    completedAt: completedAt.toISOString(),
    now,
    ...extra,
  })
  const dayOne = new Date(2026, 10, 30, 14, 55)
  const earlier = new Date(2026, 10, 20, 10, 0)

  it('day 1 with no record yet: writes the answers and clears the copy', () => {
    expect(onboardingCheckInStep(input(dayOne), null)).toEqual({ write: { mood: 4, drinks: 0 }, clearCopy: true })
  })

  it('day 1 with a record already there (written before, then cleared): writes nothing and clears the copy', () => {
    expect(onboardingCheckInStep(input(dayOne), checkInRecord('2026-11-30', { drinks: 0 }))).toEqual({ write: null, clearCopy: true })
  })

  it('a later day: never back-dates, and always clears the copy, whatever that day holds', () => {
    expect(onboardingCheckInStep(input(earlier), null)).toEqual({ write: null, clearCopy: true })
    expect(onboardingCheckInStep(input(earlier), checkInRecord('2026-11-20', { mood: 2 }))).toEqual({ write: null, clearCopy: true })
    expect(onboardingCheckInStep(input(earlier), checkInRecord('2026-11-20', { mood: 4, drinks: 0 }))).toEqual({ write: null, clearCopy: true })
  })

  it('does nothing without the health-data consent or a screen 8 answer', () => {
    expect(onboardingCheckInStep(input(dayOne, { healthConsent: 'declined' }), null)).toEqual({ write: null, clearCopy: false })
    expect(onboardingCheckInStep(input(dayOne, { answers: screen8({ mood: null, drinksToday: null }) }), null)).toEqual({ write: null, clearCopy: false })
  })
})

describe('finishing onboarding with screen 8 answered', () => {
  const today = '2026-11-30'
  const now = new Date(2026, 10, 30, 15, 0)
  // Onboarding finished a few minutes ago; on screen 8 the person answered Happy and no drinks.
  const dayOne: CheckInSetup = {
    now,
    completedAt: new Date(2026, 10, 30, 14, 55).toISOString(),
    onboarding: { checkIn: { mood: 4, drinksToday: 0 } },
  }

  it('saves them as day 1 records through the check-in store, and moves them out of the onboarding answers', async () => {
    const { store, repository, Providers } = setUpCheckIn(dayOne)
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )

    await waitFor(() => expect(store.records.find((record) => record.day === today)).toMatchObject({ mood: 4, drinks: 0, doneAt: null }))
    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
    // Home asks only what is left: sleep and food.
    expect(await screen.findByText('2 questions left')).toBeTruthy()
  })

  it('shows them as answered on the check-in sheet', async () => {
    const { Providers } = setUpCheckIn(dayOne)
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>,
    )

    expect(await screen.findByText('2 of 4 answered')).toBeTruthy()
    expect(screen.getByTestId('checkIn.mood.answer.4').props.accessibilityState).toMatchObject({ selected: true })
  })

  it('records them on the check-in day they were given: before 04:00 that is the day before', async () => {
    const { store, Providers } = setUpCheckIn({
      ...dayOne,
      now: new Date(2026, 11, 1, 2, 40),
      completedAt: new Date(2026, 11, 1, 2, 35).toISOString(),
    })
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )

    await waitFor(() => expect(store.records.map((record) => record.day)).toEqual(['2026-11-30']))
  })

  it('writes nothing without the health-data consent', async () => {
    const { store, repository, Providers } = setUpCheckIn({ ...dayOne, consent: false })
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )

    await screen.findByTestId('home.today')
    expect(store.records).toEqual([])
    expect(copyOf(repository)).toEqual({ mood: 4, drinksToday: 0 })
  })

  it('writes nothing over a day that already has a record, and clears the copy', async () => {
    const { store, repository, Providers } = setUpCheckIn({ ...dayOne, records: [checkInRecord(today, { mood: 2 })] })
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )

    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
    expect(store.records.find((record) => record.day === today)).toMatchObject({ mood: 2, drinks: null })
  })

  it('a later day: clears a stale copy whose answers the onboarding day already holds, and writes nothing', async () => {
    const { store, repository, Providers } = setUpCheckIn({
      ...dayOne,
      now: new Date(2026, 11, 2, 15, 0),
      records: [checkInRecord(today, { mood: 4, drinks: 0 })],
    })
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )

    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
    expect(store.records.map((record) => record.day)).toEqual([today])
  })
})

describe('a "yes" on a later day than setup finished', () => {
  const setupDay = '2026-11-30'
  const later: CheckInSetup = {
    now: new Date(2026, 11, 2, 15, 0),
    completedAt: new Date(2026, 10, 30, 14, 55).toISOString(),
    onboarding: { checkIn: { mood: 4, drinksToday: 0 } },
  }
  const home = (Providers: ReturnType<typeof setUpCheckIn>['Providers']) => (
    <Providers>
      <HomeScreen onOpen={jest.fn()} />
    </Providers>
  )

  it.each([
    { name: 'no check-in', records: [] },
    { name: 'a check-in with some of the answers', records: [checkInRecord(setupDay, { mood: 2 })] },
    { name: 'a check-in with both answers', records: [checkInRecord(setupDay, { mood: 2, drinks: 3 })] },
  ])('that day has $name: it stays as it is, and the copy is cleared', async ({ records }) => {
    const { store, repository, Providers } = setUpCheckIn({ ...later, records })
    await render(home(Providers))
    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
    expect(store.records).toEqual(records)
  })

  it('with the app open, and clearing fails: no score uses the copy, and the next start clears it', async () => {
    const { store, repository, Providers } = setUpCheckIn({ ...later, consent: false })
    const { saveState } = repository
    const failing = jest.fn(async () => Promise.reject(new Error('disk full')))
    repository.saveState = failing
    const scored: unknown[] = []
    let sayYes: () => Promise<unknown> = async () => undefined
    let isReady = false
    const ScoreProbe = () => {
      const { recordHealthConsent } = useOnboarding()
      const { score, status } = useCheckIn()
      sayYes = () => recordHealthConsent(true, 'en')
      isReady = status === 'ready'
      if (score.status === 'ready') scored.push({ mood: score.input?.mood, daysWithDrinksAnswer: score.input?.alcohol?.daysAnswered })
      return null
    }
    const first = await render(
      <Providers>
        <ScoreProbe />
      </Providers>,
    )
    await waitFor(() => expect(isReady).toBe(true))
    await act(async () => void (await sayYes()))
    await waitFor(() => expect(failing).toHaveBeenCalled())
    await waitFor(() => expect(scored.length).toBeGreaterThan(0))
    expect(scored).toEqual(scored.map(() => ({ mood: undefined, daysWithDrinksAnswer: 0 })))
    expect(copyOf(repository)).toEqual({ mood: 4, drinksToday: 0 })
    await first.unmount()

    repository.saveState = saveState
    await render(home(Providers))
    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
    expect(store.records).toEqual([])
  })
})

describe('a "yes" on the day setup finished, while the check-in is open', () => {
  it('the check-in stays open, and an answer given there while setup\'s answers are being moved wins', async () => {
    const { store, repository, Providers } = setUpCheckIn({
      now: new Date(2026, 10, 30, 15, 0),
      completedAt: new Date(2026, 10, 30, 14, 55).toISOString(),
      onboarding: { checkIn: { mood: 4, drinksToday: 0 } },
      consent: false,
    })
    let sayYes: () => Promise<unknown> = async () => undefined
    let answerMood: () => void = () => undefined
    const statuses: string[] = []
    const Probe = () => {
      const { recordHealthConsent } = useOnboarding()
      const { answer, status } = useCheckIn()
      sayYes = () => recordHealthConsent(true, 'en')
      answerMood = () => void answer('2026-11-30', { mood: 2 })
      statuses.push(status)
      return null
    }
    await render(
      <Providers>
        <Probe />
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>,
    )
    await waitFor(() => expect(statuses.at(-1)).toBe('ready'))
    const whenOpen = statuses.length

    const { saveAnswers } = store
    let goOn: () => void = () => undefined
    const isMoving = new Promise<void>((resolve) => {
      store.saveAnswers = async (...args) => {
        store.saveAnswers = saveAnswers
        resolve()
        await new Promise<void>((release) => {
          goOn = release
        })
        await saveAnswers(...args)
      }
    })
    await act(async () => void (await sayYes()))
    await act(async () => isMoving)
    await act(async () => answerMood())
    await act(async () => goOn())

    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
    await waitFor(() => expect(screen.getByTestId('checkIn.mood.answer.2').props.accessibilityState).toMatchObject({ selected: true }))
    expect(store.records).toEqual([expect.objectContaining({ day: '2026-11-30', mood: 2, drinks: 0 })])
    expect(new Set(statuses.slice(whenOpen))).toEqual(new Set(['ready']))
  })
})

// Dr. Fatima's review: a Clear on day 1 is final, even if clearing the onboarding copy failed after the write.
describe('Clear on day 1, then a reload', () => {
  const dayOne: CheckInSetup = {
    now: new Date(2026, 10, 30, 15, 0),
    completedAt: new Date(2026, 10, 30, 14, 55).toISOString(),
    onboarding: { checkIn: { mood: 4, drinksToday: 0 } },
  }
  const today = '2026-11-30'

  const clearMoodThenReload = async (failCopyClear: boolean) => {
    const { store, repository, Providers } = setUpCheckIn(dayOne)
    const saveState = repository.saveState
    if (failCopyClear) repository.saveState = async () => Promise.reject(new Error('disk full'))
    const sheet = (
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>
    )
    const first = await render(sheet)
    await screen.findByText('2 of 4 answered')
    expect(copyOf(repository)).toEqual(failCopyClear ? { mood: 4, drinksToday: 0 } : { mood: null, drinksToday: null })

    await fireEvent.press(screen.getByTestId('checkIn.mood.clear'))
    await waitFor(() => expect(store.records.find((record) => record.day === today)?.mood).toBeNull())
    await first.unmount()

    repository.saveState = saveState
    await render(sheet)
    expect(await screen.findByText('1 of 4 answered')).toBeTruthy()
    return { store, repository }
  }

  it("doesn't bring screen 8's mood back after a Clear on day 1 and a reload", async () => {
    const { store } = await clearMoodThenReload(false)
    expect(store.records.find((record) => record.day === today)).toMatchObject({ mood: null, drinks: 0 })
  })

  it("doesn't bring screen 8's mood back when clearing the onboarding copy failed after the check-in write", async () => {
    const { store, repository } = await clearMoodThenReload(true)
    expect(store.records.find((record) => record.day === today)).toMatchObject({ mood: null, drinks: 0 })
    await waitFor(() => expect(copyOf(repository)).toEqual({ mood: null, drinksToday: null }))
  })
})

// Kataoka, 11 Dec 2026 (daily check-in 4.3, "Onboarding day"): no morning window on the day onboarding finished.
describe('onboarding day: no morning window', () => {
  const morningOnboarding: CheckInSetup = {
    now: new Date(2026, 10, 30, 9, 5),
    completedAt: new Date(2026, 10, 30, 9, 0).toISOString(),
    onboarding: { checkIn: { mood: 4, drinksToday: 0 } },
  }

  it('onboarding at 09:00: today\'s Food unanswered, today\'s Alcohol answered from screen 8, no "yesterday" card, and the edit hint', async () => {
    const { store, Providers } = setUpCheckIn(morningOnboarding)
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>,
    )

    expect(await screen.findByText('2 of 4 answered')).toBeTruthy()
    expect(screen.getByText('What did you eat today?')).toBeTruthy()
    expect(screen.getByText('Alcohol today')).toBeTruthy()
    expect(screen.queryByText(/yesterday/i)).toBeNull()
    expect(screen.getByText('You can change these until tomorrow morning.')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('checkIn.food.option.fruit'))
    await waitFor(() => expect(store.records.map((record) => record.day)).toEqual(['2026-11-30']))
    expect(store.records[0]).toMatchObject({ goodGroups: ['fruit'], drinks: 0 })
  })

  it('the next day at 09:00: the yesterday cards ask about the onboarding day', async () => {
    const { store, Providers } = setUpCheckIn({
      ...morningOnboarding,
      now: new Date(2026, 11, 1, 9, 0),
      records: [checkInRecord('2026-11-30', { mood: 4, drinks: 0 })],
    })
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>,
    )

    expect(await screen.findByText('What did you eat yesterday?')).toBeTruthy()
    // Yesterday's Alcohol was answered on screen 8, so it is not asked again.
    expect(screen.queryByText('Alcohol yesterday')).toBeNull()

    await fireEvent.press(screen.getByTestId('checkIn.food.option.fruit'))
    await waitFor(() => expect(store.records.find((record) => record.day === '2026-11-30')).toMatchObject({ goodGroups: ['fruit'] }))
  })
})
