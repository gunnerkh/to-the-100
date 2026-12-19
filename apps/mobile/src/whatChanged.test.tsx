import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { ScrollView } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { ScoreInfoScreen } from './components'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { measuredPillarsOf } from './scoreTrend'
import { openTestDatabase } from './sync/testDatabase'

// RF-23 reader 2: How your score works, What changed this week (pillar-detail 14.4). Today's areas against the last
// review day's daily score row, the same row Home's trend reads.

// Tuesday 1 December 2026, 15:00. Onboarding was on 20 November; the review day is Sunday 29 November.
const now = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'
const reviewDay = '2026-11-29'

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const answers: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes', ...onboarding }

const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) => {
  const day = addDays(today, index - 39)
  return checkInRecord(day, { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false })
})
const sources: DayScoringSources = { answers, records: seeded, country: 'GB', health: null, weekly: null, quitPlan: null, tobaccoRow: null }
const todayScore = scoreForDay(today, sources)
const reviewDayScore = scoreForDay(reviewDay, sources)

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let ids = 0

// One spy for the file, cleared before each test, so a failed scroll test can't pass its calls on to the next one.
let scrollTo: jest.SpyInstance
beforeAll(() => {
  scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined)
})
afterAll(() => scrollTo.mockRestore())

beforeEach(async () => {
  scrollTo.mockClear()
  db = await openTestDatabase()
  repository = createScoreSnapshotRepository(db)
  ids = 0
})

// The review day's row as the writer saves it, with other areas or another config when given.
const seedReviewDay = (change: { configVersion?: string; pillarFractions?: Record<string, number> } = {}) =>
  repository.saveScoreSnapshot(reviewDay, { ...toScoreSnapshotInput(reviewDayScore), ...change }, { updatedAt: 't', newId: () => `seed-${(ids += 1)}` })

const reviewDayFractions = () => ({ ...(toScoreSnapshotInput(reviewDayScore).pillarFractions as Record<string, number>) })

// Lets the check-in load, save today's row and read the review day's row.
const settle = async () => {
  for (let tick = 0; tick < 25; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

const renderInfo = async ({ consent = true, section }: { consent?: boolean; section?: 'whatChanged' } = {}) => {
  const { Providers, store } = setUpCheckIn({ onboarding, records: [...seeded], now, consent })
  store.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => now,
    newId: () => `s-${(ids += 1)}`,
    readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
  })
  await render(
    <Providers>
      <ScoreInfoScreen onOpen={jest.fn()} onBack={jest.fn()} section={section} />
    </Providers>,
  )
  await screen.findByTestId('scoreInfo.screen')
  await settle()
}

// An area the score measures on both days, and one it measures on neither.
const measuredToday = measuredPillarsOf(todayScore)
const notMeasured = (['healthNumbers', 'purpose', 'fitness', 'familyFriends'] as const).find((id) => !measuredToday.includes(id))!

describe('What changed this week from the daily score rows', () => {
  it('lists a newly measured area and an area no longer counted, added first, under the heading', async () => {
    expect(measuredToday).toContain('food')
    expect(notMeasured).toBe('healthNumbers')
    const { food: _added, ...fractions } = reviewDayFractions()
    await seedReviewDay({ pillarFractions: { ...fractions, healthNumbers: 0.5 } })
    await renderInfo()

    const section = screen.getByTestId('scoreInfo.section.whatChanged')
    expect(section).toHaveTextContent(
      "What changed this week" + 'New area added: Food' + "Health numbers isn't counted right now. It comes back when new data arrives.",
    )
    expect(screen.getByTestId('scoreInfo.screen.change.added.food')).toHaveTextContent('New area added: Food')
    expect(screen.getByTestId('scoreInfo.screen.change.paused.healthNumbers')).toBeTruthy()
    // Never a warning word.
    expect(section).not.toHaveTextContent(/dropped|lost|expired/i)
  })

  it('is hidden when the same areas are measured as on the review day', async () => {
    await seedReviewDay()
    await renderInfo()
    expect(screen.queryByTestId('scoreInfo.section.whatChanged')).toBeNull()
  })

  it("recalculates a row from another config in memory: the old row's areas are not compared, and the row is kept", async () => {
    const { food: _missing, ...fractions } = reviewDayFractions()
    await seedReviewDay({ configVersion: 'v0', pillarFractions: fractions })
    await renderInfo()

    expect(screen.queryByTestId('scoreInfo.section.whatChanged')).toBeNull()
    expect(await repository.listScoreSnapshots(reviewDay, reviewDay)).toMatchObject([{ configVersion: 'v0', pillarFractions: fractions }])
  })

  it('is hidden with score consent off (14.5), even with a changed row', async () => {
    const { food: _added, ...fractions } = reviewDayFractions()
    await seedReviewDay({ pillarFractions: fractions })
    await renderInfo({ consent: false })

    expect(screen.getByText(/Your score is off/)).toBeOnTheScreen()
    expect(screen.queryByTestId('scoreInfo.section.whatChanged')).toBeNull()
  })

  it('"See what changed" (?section=whatChanged) scrolls to the section once, without animation', async () => {
    const { food: _added, ...fractions } = reviewDayFractions()
    await seedReviewDay({ pillarFractions: fractions })
    await renderInfo({ section: 'whatChanged' })

    const section = screen.getByTestId('scoreInfo.section.whatChanged')
    await fireEvent(section, 'layout', { nativeEvent: { layout: { x: 0, y: 1240, width: 390, height: 120 } } })
    await fireEvent(section, 'layout', { nativeEvent: { layout: { x: 0, y: 1300, width: 390, height: 120 } } })
    expect(scrollTo.mock.calls).toEqual([[{ y: 1240, animated: false }]])
  })

  it('opens at the top without the section parameter', async () => {
    const { food: _added, ...fractions } = reviewDayFractions()
    await seedReviewDay({ pillarFractions: fractions })
    await renderInfo()

    await fireEvent(screen.getByTestId('scoreInfo.section.whatChanged'), 'layout', { nativeEvent: { layout: { x: 0, y: 1240, width: 390, height: 120 } } })
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
