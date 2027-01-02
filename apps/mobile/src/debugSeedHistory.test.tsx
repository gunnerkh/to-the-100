import { act, cleanup, render, screen, waitFor } from '@testing-library/react-native'
import { createScoreSnapshotRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { setUpCheckIn } from './checkInTestHarness'
import { DebugSeedScreen, PastWeekScreen, ProgressScreen } from './components'
import { seedOnboardingFinishFor, seedReviewDayFor, type SeedScenarioName } from './debugSeed'
import { createDevClock } from './devClock'
import { saveAppSeedPastWeeks } from './debugSeedServices'
import { openAgreedDatabase, storeSyncedHealthYes } from './healthConsentTestHarness'
import { historyFromSetup } from './reviewDays'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { lastReviewDayBefore } from './scoreTrend'
import type { AppSync } from './sync'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// The Progress scenarios of the seed link (debugSeed.ts), run as on a fresh install.

// Only what the writer of past weeks uses.
const mockOpenAppSync = jest.fn<Promise<Pick<AppSync, 'weeklyAnswers' | 'focus' | 'focusDays' | 'deviceId'>>, []>()
jest.mock('./onboardingServices', () => ({ appReadingChanges: { notify: jest.fn() }, openAppDatabase: jest.fn(), openAppSync: () => mockOpenAppSync() }))
let mockIds = 0
jest.mock('expo-crypto', () => ({ randomUUID: () => `00000000-0000-4000-8000-${String((mockIds += 1)).padStart(12, '0')}` }))
jest.mock('expo-sqlite/kv-store', () => ({ SQLiteStorage: jest.fn() }))

// Jest's setup reports a font scale of 2, which has no number row.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const seed = async (scenario: SeedScenarioName, realNow: Date) => {
  const repository = createScoreSnapshotRepository(await openAgreedDatabase())
  const clock = createDevClock({ storage: { read: () => null, write: () => undefined }, realNow: () => realNow })
  const harness = setUpCheckIn({ consent: false, completedAt: realNow.toISOString(), services: { now: clock.now } })
  let ids = 0
  harness.store.scoreSnapshots = createScoreSnapshotStore(repository, { now: clock.now, newId: () => `s-${(ids += 1)}` })
  const onFinished = jest.fn()
  await render(
    <harness.Providers>
      <DebugSeedScreen
        scenario={scenario}
        openCheckInStore={async () => harness.store}
        onFinished={onFinished}
        clock={clock}
        moveOnboardingFinish={async (completedAt) => {
          harness.repository.state = { ...harness.repository.state!, completedAt }
        }}
        savePastWeeks={async () => undefined}
      />
      <ProgressScreen onOpen={jest.fn()} />
    </harness.Providers>,
  )
  await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
  // The app scores the last days again after the seed: give it time to change a number that isn't right.
  await act(async () => new Promise((resolve) => setTimeout(resolve, 300)))
  return repository
}

// Sunday 29 November to Saturday 5 December 2026: the review day follows the weekday.
const week = Array.from({ length: 7 }, (_, index) => addDays('2026-11-29', index))

describe('Progress seed scenarios', () => {
  it.each(week)('on %s: eight weeks with one gap, also after the app scored the last days again', async (today) => {
    const now = new Date(`${today}T15:00:00`)
    const repository = await seed('historyEightWeeks', now)

    const lastDay = lastReviewDayBefore(today, historyFromSetup(seedReviewDayFor('historyEightWeeks', today)!))
    const oldest = addDays(lastDay, -49)
    expect(seedOnboardingFinishFor('historyEightWeeks', today)?.slice(0, 10)).toBe(addDays(oldest, -6))
    const rows = await repository.listScoreSnapshots(oldest, lastDay)
    expect(rows.filter(({ day }) => (Date.parse(lastDay) - Date.parse(day)) % (7 * 86_400_000) === 0).map(({ score }) => score)).toEqual([78, 81, 80, 85, 84, 88, 91])
    await waitFor(() => expect(screen.getByTestId('progress.history.numbers')).toHaveTextContent('788180—85848891'))
    expect(screen.getAllByTestId(/^progress\.past\.week\./)).toHaveLength(8)
  })

  it('one week: the sentence, and one row in the list', async () => {
    await seed('historyOneWeek', new Date(2026, 11, 1, 15, 0))

    await waitFor(() => expect(screen.getByTestId('progress.history.notYet')).toBeOnTheScreen())
    expect(screen.getAllByTestId(/^progress\.past\.week\./)).toHaveLength(1)
    expect(screen.getByTestId('progress.past.week.2026-11-29')).toHaveTextContent(/^23 – 29 Nov91/)
  })

  // With the app's own writer and the real tables: the pictures of an opened week (progress.html, frames 5 and 7).
  const seedWeeks = async (today: string, savePastWeeks?: typeof saveAppSeedPastWeeks) => {
    const realNow = new Date(`${today}T15:00:00`)
    const clock = createDevClock({ storage: { read: () => null, write: () => undefined }, realNow: () => realNow })
    const harness = await setUpWeeklyReview({ consent: false, now: realNow, completedAt: realNow.toISOString() })
    await storeSyncedHealthYes(harness.db)
    const { weeklyAnswers, focus } = harness.repositories
    mockOpenAppSync.mockResolvedValue({ weeklyAnswers, focus, focusDays: harness.focusDaysRepository, deviceId: 'phone-a' })
    let ids = 0
    harness.checkInStore.scoreSnapshots = createScoreSnapshotStore(createScoreSnapshotRepository(harness.db), { now: () => realNow, newId: () => `s-${(ids += 1)}` })
    const onFinished = jest.fn()
    await render(
      <harness.Providers>
        <DebugSeedScreen
          scenario="historyEightWeeks"
          openCheckInStore={async () => harness.checkInStore}
          onFinished={onFinished}
          clock={clock}
          moveOnboardingFinish={async (completedAt) => {
            harness.onboardingRepository.state = { ...harness.onboardingRepository.state!, completedAt }
          }}
          savePastWeeks={savePastWeeks}
        />
        <ProgressScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    const open = async (day: string) => {
      await cleanup()
      await render(
        <harness.Providers>
          <PastWeekScreen day={day} onBack={jest.fn()} />
        </harness.Providers>,
      )
      await waitFor(() => expect(screen.getByTestId('progress.week.title')).toBeOnTheScreen())
    }
    return { onFinished, open, repositories: harness.repositories }
  }

  it.each(week)('on %s: one week with a score and its focus reached, one without a score and 3 of 5 days, both with answers', async (today) => {
    const { onFinished, open } = await seedWeeks(today, saveAppSeedPastWeeks)
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 300)))
    // The answers of those weeks are too old to change the newest score.
    await waitFor(() => expect(screen.getByTestId('progress.history.numbers')).toHaveTextContent('788180—85848891'))

    const lastDay = lastReviewDayBefore(today, historyFromSetup(seedReviewDayFor('historyEightWeeks', today)!))
    await open(addDays(lastDay, -42))
    expect(screen.getByTestId('progress.week.score')).toHaveTextContent(/^81/)
    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(/^Focus · Activity.*5 of 5 days$/)
    expect(screen.getByTestId('progress.week.answers')).toHaveTextContent(/conversation5\sdays.*exercise2\sdays.*sitting a day6\shours.*videos a day2\shours$/)

    // The longest area name, one day too few, an area that was not measured, and Smoke-free as "Quit plan".
    await open(addDays(lastDay, -35))
    expect(screen.getByTestId('progress.week.score')).toHaveTextContent(/^80/)
    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(/^Focus · Fitness and strength.*1 of 2 days$/)
    expect(screen.getByTestId('progress.week.area.smokeFree')).toHaveTextContent('Smoke-freeQuit plan')
    expect(screen.getByTestId('progress.week.area.purpose')).toHaveTextContent(/—$/)
    expect(screen.getByTestId('progress.week.notMeasured')).toBeOnTheScreen()

    await open(addDays(lastDay, -28))
    expect(screen.getByTestId('progress.week.noScore')).toBeOnTheScreen()
    expect(screen.getByTestId('progress.week.focus')).toHaveTextContent(/^Focus · Food.*3 of 5 days$/)
    expect(screen.getByTestId('progress.week.answers')).toHaveTextContent(/conversation4\sdays.*exercise0\sdays$/)
  })

  it('without the writer of the weeks it stops with the error', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { onFinished, repositories } = await seedWeeks('2026-12-01')

    expect(await screen.findByTestId('debug.seed.state.error')).toBeOnTheScreen()
    expect(onFinished).not.toHaveBeenCalled()
    expect(await repositories.weeklyAnswers.listWeeks('2026-01-01', '2026-12-31')).toEqual([])
  })
})
