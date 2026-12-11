import { render, screen, waitFor } from '@testing-library/react-native'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { CheckInSheet, HomeScreen } from './components'
import { emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { onboardingCheckInDay, onboardingCheckInPatch } from './onboardingCheckIn'

// MF-15, onboarding T9: screen 8's mood and drinks are day 1's check-in answers (daily check-in 4.2).

const screen8 = (checkIn: OnboardingAnswers['checkIn'], extra: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({
  ...emptyAnswers,
  alcohol: 'yes',
  checkIn,
  ...extra,
})

describe('onboardingCheckInDay', () => {
  it('uses the check-in day onboarding finished on, which starts at 04:00', () => {
    const answers = screen8({ mood: 4, drinksToday: null })
    const lateNight = new Date(2026, 11, 1, 2, 30)
    expect(onboardingCheckInDay({ answers, completedAt: lateNight.toISOString(), now: new Date(2026, 11, 1, 3, 0) })).toBe('2026-11-30')
    expect(onboardingCheckInDay({ answers, completedAt: new Date(2026, 11, 1, 4, 0).toISOString(), now: new Date(2026, 11, 1, 4, 5) })).toBe('2026-12-01')
  })

  it('never back-dates answers from an earlier day, and does nothing without an answer', () => {
    const now = new Date(2026, 10, 30, 15, 0)
    expect(onboardingCheckInDay({ answers: screen8({ mood: 4, drinksToday: null }), completedAt: '2026-11-20T10:00:00.000Z', now })).toBeNull()
    expect(onboardingCheckInDay({ answers: screen8({ mood: null, drinksToday: null }), completedAt: now.toISOString(), now })).toBeNull()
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

  it('never replaces an answer the check-in already holds', () => {
    const existing = checkInRecord('2026-11-30', { mood: 2 })
    expect(onboardingCheckInPatch({ answers: screen8({ mood: 5, drinksToday: 1 }), healthConsent: 'granted' }, existing)).toEqual({ drinks: 1 })
  })
})

describe('finishing onboarding with screen 8 answered', () => {
  const today = '2026-11-30'
  const now = new Date(2026, 10, 30, 15, 0)
  // Onboarding finished a few minutes ago, on screen 8 the person answered Happy and no drinks.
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
    await waitFor(() => expect(JSON.parse(repository.state?.answers ?? '{}').checkIn).toEqual({ mood: null, drinksToday: null }))
    // Home asks only what is left: sleep and food.
    expect(await screen.findByText('2 questions left')).toBeTruthy()
  })

  it('shows them as answered on the check-in sheet', async () => {
    const { Providers } = setUpCheckIn(dayOne)
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onNeedHelp={jest.fn()} />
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
    expect(JSON.parse(repository.state?.answers ?? '{}').checkIn).toEqual({ mood: 4, drinksToday: 0 })
  })

  it('keeps an answer the check-in already holds for that day', async () => {
    const { store, Providers } = setUpCheckIn({ ...dayOne, records: [checkInRecord(today, { mood: 2 })] })
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )

    await waitFor(() => expect(store.records.find((record) => record.day === today)).toMatchObject({ mood: 2, drinks: 0 }))
  })
})
