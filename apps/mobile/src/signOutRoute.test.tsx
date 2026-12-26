import { createCheckInRepository, createWeeklyAnswersRepository, createWeeklyReviewStateRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { Text } from 'react-native'
import SignOutRoute from './app/sign-out'
import { takeExportRowFocusRequest } from './exportRowFocus'
import { useOnboarding } from './hooks'
import { emptyAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { openPersonalDatabase } from './onboardingServices'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import { emptyLocalState } from './weeklyReview'

// Me → Sign out reads the "only on this phone" list from the real tables (RF-210, ruling 4.1).

jest.mock('./onboardingServices', () => ({
  ...jest.requireActual('./onboardingServices'),
  openAppSync: jest.fn(async () => ({ signOut: jest.fn(), wipe: jest.fn() })),
  openPersonalDatabase: jest.fn(),
}))

const updatedAt = '2026-12-20T10:00:00.000Z'
let ids = 0
const options = { updatedAt, newId: () => `id-${(ids += 1)}` }

const openSignOut = async (answers: Partial<OnboardingAnswers>, database: SqlDatabase | null) => {
  jest.mocked(openPersonalDatabase).mockImplementation(async () => {
    if (!database) throw new Error('locked')
    return database
  })
  const repository = createMemoryRepository({ currentStep: 'save', answers: serializeAnswers({ ...emptyAnswers, ...answers }), completedAt: updatedAt, updatedAt })
  const Layout = () => (
    <OnboardingTestProviders repository={repository} services={createFakeServices()}>
      <Stack screenOptions={{ headerShown: false }} />
    </OnboardingTestProviders>
  )
  const Me = () => (useOnboarding().status === 'ready' ? <Text testID="me">me</Text> : null)
  await renderRouter({ _layout: Layout, index: Me, 'sign-out': SignOutRoute }, { initialUrl: '/' })
  await screen.findByTestId('me')
  await act(async () => router.push('/sign-out'))
  await screen.findByTestId('me.signOut.confirm')
}

const lines = ['review', 'score', 'sleep', 'logs', 'setup']
const shown = () => lines.filter((line) => screen.queryByTestId(`me.signOut.phoneOnly.${line}`) !== null)

const withHalfReview = async (isCompleted: boolean) => {
  const db = await openTestDatabase()
  const weekStart = '2026-12-14'
  const state = { ...emptyLocalState, who5Draft: { weekStart, answers: [3, null, null, null, null] } }
  await createWeeklyReviewStateRepository(db).set('review', JSON.stringify(state), updatedAt)
  if (isCompleted) await createWeeklyAnswersRepository(db).markCompleted(weekStart, updatedAt, options)
  return db
}

describe('Me → Sign out', () => {
  it('nothing only on this phone: no card', async () => {
    await openSignOut({}, await openTestDatabase())
    expect(screen.getByTestId('me.signOut.confirm')).toBeEnabled()
    expect(screen.queryByTestId('me.signOut.phoneOnly')).toBeNull()
  })

  it('shows the lines that are true, read from the phone', async () => {
    const db = await withHalfReview(false)
    await createCheckInRepository(db).saveAnswers('2026-12-19', { sleepStart: '23:00', sleepEnd: '07:00' }, options)
    await openSignOut({ reasons: ['travel'] }, db)
    await screen.findByTestId('me.signOut.phoneOnly')
    expect(shown()).toEqual(['review', 'sleep', 'setup'])
  })

  it('a finished review is not an unfinished one', async () => {
    await openSignOut({ alcohol: 'yes' }, await withHalfReview(true))
    await screen.findByTestId('me.signOut.phoneOnly')
    expect(shown()).toEqual(['score'])
  })

  it('a database that cannot be opened: the lines it cannot check show', async () => {
    await openSignOut({}, null)
    await screen.findByTestId('me.signOut.phoneOnly')
    expect(shown()).toEqual(['review', 'sleep', 'logs'])
  })

  it('the export link goes back to Me, onto the Export my data row', async () => {
    await openSignOut({ alcohol: 'yes' }, await openTestDatabase())
    await fireEvent.press(await screen.findByTestId('me.signOut.phoneOnly.exportLine'))
    expect(await screen.findByTestId('me')).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
    expect(takeExportRowFocusRequest()).toBe(true)
  })
})
