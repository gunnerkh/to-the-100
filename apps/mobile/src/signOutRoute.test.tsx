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
import { openAgreedDatabase } from './healthConsentTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import { emptyLocalState } from './weeklyReview'

// Me → Sign out reads the "only on this phone" list from the real tables (RF-210, ruling 4.1).

jest.mock('./onboardingServices', () => ({
  ...jest.requireActual('./onboardingServices'),
  openAppSync: jest.fn(async () => ({
    signOut: jest.fn(async () => ({ pending: 1, stuck: 0, healthErasePending: false, heldOnPhone: false })),
    wipe: jest.fn(),
  })),
  openPersonalDatabase: jest.fn(),
}))

const updatedAt = '2026-12-20T10:00:00.000Z'
let ids = 0
const options = { updatedAt, newId: () => `id-${(ids += 1)}` }

const openSignOut = async (answers: Partial<OnboardingAnswers>, database: SqlDatabase | null, opened: Promise<void> = Promise.resolve()) => {
  jest.mocked(openPersonalDatabase).mockImplementation(async () => {
    await opened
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

const lines = ['review', 'sleep', 'logs', 'setup']
const shown = () => lines.filter((line) => screen.queryByTestId(`me.signOut.phoneOnly.${line}`) !== null)

const withHalfReview = async (isCompleted: boolean) => {
  const db = await openAgreedDatabase()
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

  it('sleep times the account has: no line (RF-210 part S)', async () => {
    const db = await withHalfReview(false)
    await createCheckInRepository(db).saveAnswers('2026-12-19', { sleepStart: '23:00', sleepEnd: '07:00' }, options)
    await db.run('UPDATE checkins SET sleep_sync = 0')
    await openSignOut({ reasons: ['travel'] }, db)
    await screen.findByTestId('me.signOut.phoneOnly')
    expect(shown()).toEqual(['review', 'setup'])
  })

  it('a finished review is not an unfinished one', async () => {
    await openSignOut({ reasons: ['travel'] }, await withHalfReview(true))
    await screen.findByTestId('me.signOut.phoneOnly')
    expect(shown()).toEqual(['setup'])
  })

  it('a database that cannot be opened: the lines it cannot check show', async () => {
    await openSignOut({}, null)
    await screen.findByTestId('me.signOut.phoneOnly')
    expect(shown()).toEqual(['review', 'sleep', 'logs', 'setup'])
  })

  // Hirao: a slow read must not start another one later, when the wipe may have made a new, empty database.
  it.each([
    ['the limit passes', false],
    ['the limit passes and "Sign out" is tapped', true],
  ])('a slow first read, then %s: no second read starts', async (_name, tapsSignOut) => {
    const db = await withHalfReview(false)
    let finishFirstRead = () => {}
    const firstRead = new Promise<void>((resolve) => (finishFirstRead = resolve))
    const getFirst = jest.spyOn(db, 'getFirst').mockImplementation(async (sql) => {
      if (!sql.includes('weekly_review_state')) return null
      await firstRead
      return { value: JSON.stringify({ ...emptyLocalState, who5Draft: { weekStart: '2026-12-14', answers: [3, null, null, null, null] } }) } as never
    })
    const getAll = jest.spyOn(db, 'getAll')
    await openSignOut({}, db)
    await act(async () => jest.advanceTimersByTime(1000))
    expect(shown()).toEqual(lines)
    if (tapsSignOut) await fireEvent.press(screen.getByTestId('me.signOut.confirm'))
    const opens = jest.mocked(openPersonalDatabase).mock.calls.length
    const reads = getFirst.mock.calls.length + getAll.mock.calls.length
    await act(async () => finishFirstRead())
    await act(async () => jest.advanceTimersByTime(100))
    expect(jest.mocked(openPersonalDatabase).mock.calls.length).toBe(opens)
    expect(getFirst.mock.calls.length + getAll.mock.calls.length).toBe(reads)
  })

  it('a database that opens only after the limit is not read', async () => {
    const db = await openTestDatabase()
    let open = () => {}
    await openSignOut({}, db, new Promise<void>((resolve) => (open = resolve)))
    await act(async () => jest.advanceTimersByTime(1000))
    const reads = [jest.spyOn(db, 'getFirst'), jest.spyOn(db, 'getAll')]
    await act(async () => open())
    await act(async () => jest.advanceTimersByTime(100))
    for (const read of reads) expect(read).not.toHaveBeenCalled()
  })

  it('the export link goes back to Me, onto the Export my data row', async () => {
    await openSignOut({ reasons: ['travel'] }, await openTestDatabase())
    await fireEvent.press(await screen.findByTestId('me.signOut.phoneOnly.exportLine'))
    expect(await screen.findByTestId('me')).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
    expect(takeExportRowFocusRequest()).toBe(true)
  })
})
