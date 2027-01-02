import { act, render, screen, waitFor } from '@testing-library/react-native'
import { createScoreSnapshotRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { setUpCheckIn } from './checkInTestHarness'
import { DebugSeedScreen, ProgressScreen } from './components'
import { seedOnboardingFinishFor, seedReviewDayFor, type SeedScenarioName } from './debugSeed'
import { createDevClock } from './devClock'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { historyFromSetup } from './reviewDays'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { lastReviewDayBefore } from './scoreTrend'

// The Progress scenarios of the seed link (debugSeed.ts), run as on a fresh install.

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
})
