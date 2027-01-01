import { render, screen, act } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository, type TobaccoInput } from '@tothe100/platform-storage'
import { I18nextProvider } from 'react-i18next'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { HomeScreen } from './components'
import { ScoreCard } from './components/HomeScreen/ScoreCard'
import { useHomeView, useOnboarding, useQuitPlan } from './hooks'
import type { ScoreCardView } from './homeState'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { scoringQuitPlanFor } from './quitPlan'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// RF-121 follow-up (Halimat, after #485): once Home is ready the check-in keeps its loaded records, but the quit plan can
// read the tobacco row again mid-session (a tobacco row pulled from another phone, the app back on a later check-in
// day, a retry). The score changes in place when the new row lands; during that read the status line must not blank or
// flash, the card must not change height, and the number must never be 0 or an empty ring. Every Home frame from the
// trigger to the settled score is recorded: its number, its status line text and the rows its card reserves.

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Tuesday 1 December 2026, 15:00. Onboarding on 20 November; the review day is Sunday 29 November.
const now = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'
const reviewDay = '2026-11-29'

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10 },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const answers: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes', ...onboarding }
const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) => {
  const day = addDays(today, index - 39)
  return checkInRecord(day, { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false })
})

// The row at load: a smoker with no plan. The row pulled later: a quit plan that started 20 days ago on another phone.
const smoking: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const quitting: TobaccoInput = { ...smoking, status: 'quitting', quitDate: addDays(today, -20) }
const sourcesWith = (row: TobaccoInput): DayScoringSources => ({
  answers,
  records: seeded,
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: scoringQuitPlanFor(row),
  tobaccoRow: row,
  readings: null,
  setupDay: '2026-11-20',
})
const scoreAtLoad = scoreForDay(today, sourcesWith(smoking)).score!
const scoreAfterPull = scoreForDay(today, sourcesWith(quitting)).score!
const reviewDayScore = scoreForDay(reviewDay, sourcesWith(smoking))

// Every score card Home renders, in order, once onboarding is read.
let cards: ScoreCardView[] = []
const Recorder = () => {
  const { scoreCard } = useHomeView()
  const { status } = useOnboarding()
  if (status === 'ready' && cards.at(-1) !== scoreCard) cards.push(scoreCard)
  return null
}
let quitPlanStatus: string | null = null
const QuitPlanProbe = () => {
  quitPlanStatus = useQuitPlan().status
  return null
}

type Frame = { number: number | null; ring: boolean; status: string | null; rows: number }

// What ScoreCard draws for a recorded card: the number, whether the ring is drawn, the status line and the reserved rows
// ("out of 100", the status line or its room, the areas line, the link row or its room), as in homeTrend.test.tsx.
const frameOf = async (card: ScoreCardView): Promise<Frame> => {
  await render(
    <I18nextProvider i18n={createI18n({ language: 'en' })}>
      <ScoreCard card={card} layout="default" failed={false} onOpen={jest.fn()} />
    </I18nextProvider>,
  )
  const hidden = { includeHiddenElements: true }
  const has = (testID: RegExp) => screen.queryAllByTestId(testID, hidden).length > 0
  const statusLine = screen.queryByTestId('home.score.status')
  const statusText = statusLine ? [statusLine.props.children].flat(Infinity).filter((part) => typeof part === 'string').join('') : null
  return {
    number: card.kind === 'number' ? card.score : null,
    ring: has(/^home\.score\.state\.number$/),
    status: statusText ?? (statusLine ? '' : null),
    rows: [
      screen.queryAllByText('out of 100', hidden).length > 0,
      has(/^home\.score\.status(\.sample)?$/),
      has(/^home\.score\.areas/),
      has(/^home\.score\.(seeWhy|seeWhatChanged|howItWorks)(\.room)?$/),
    ].filter(Boolean).length,
  }
}

const waitUntil = async (check: () => boolean) => {
  for (let tick = 0; tick < 150 && !check(); tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(check()).toBe(true)
}

let repository: ScoreSnapshotRepository
beforeEach(async () => {
  repository = createScoreSnapshotRepository(await openAgreedDatabase())
  cards = []
  quitPlanStatus = null
})

describe('RF-121 follow-up: Home while the quit plan reloads mid-session (Halimat, after #485)', () => {
  it('a pulled tobacco row changes the number in place: no blank or flashing status line, same height, never 0 or an empty ring', async () => {
    expect(scoreAfterPull).not.toBe(scoreAtLoad)
    // A review-day row 3 below today's score, so the ready card has a trend line.
    await repository.saveScoreSnapshot(reviewDay, { ...toScoreSnapshotInput(reviewDayScore), score: scoreAtLoad - 3 }, { updatedAt: 't', newId: () => 'seed-1' })

    const { Providers, store, quitPlanStore } = setUpCheckIn({ onboarding, records: [...seeded], now, tobacco: smoking })
    let ids = 0
    store.scoreSnapshots = createScoreSnapshotStore(repository, {
      now: () => now,
      newId: () => `s-${(ids += 1)}`,
      readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
      hasFinishedFirstPull: async () => true,
      onFirstPullFinished: () => () => undefined,
      readStoredHealthImportSince: async () => null,
    })
    // The app's trigger: sync pulled the `tobacco` table (onAnyTableChanged(sync, quitPlanSyncTables)).
    const pullListeners = new Set<() => void>()
    quitPlanStore!.onExternalChange = (listener) => {
      pullListeners.add(listener)
      return () => pullListeners.delete(listener)
    }
    // The re-read of the row waits until released, so every frame of the reload window is drawn.
    let hold: Promise<void> | null = null
    const load = quitPlanStore!.load
    quitPlanStore!.load = async () => {
      if (hold) await hold
      return load()
    }

    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
        <Recorder />
        <QuitPlanProbe />
      </Providers>,
    )
    await screen.findByTestId('home.score.state.number')
    await waitUntil(() => screen.queryByTestId('home.score.status')?.props.children !== undefined && cards.at(-1)?.kind === 'number' && (cards.at(-1) as { status: { kind: string } }).status.kind === 'trend')
    expect(cards.at(-1)).toMatchObject({ kind: 'number', score: scoreAtLoad, status: { kind: 'trend' } })
    expect(pullListeners.size).toBe(1)

    // The pull lands: the row changes on disk, the quit plan reads it again while Home stays on screen.
    let release: () => void = () => undefined
    hold = new Promise((resolve) => {
      release = resolve
    })
    quitPlanStore!.row = { ...quitting, id: 'tobacco-1', updatedAt: 't2' }
    const from = cards.length - 1
    await act(async () => pullListeners.forEach((listener) => listener()))
    // Held: several timer steps with the read in flight.
    for (let step = 0; step < 5; step += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(quitPlanStatus).toBe('ready')
    const heldFrames = cards.length - from
    hold = null
    release()
    await waitUntil(() => cards.at(-1)?.kind === 'number' && (cards.at(-1) as { score: number }).score === scoreAfterPull)
    // Let the score writer and the trend read run after the change.
    for (let step = 0; step < 10; step += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))

    const window = cards.slice(from)
    const frames: Frame[] = []
    for (const card of window) frames.push(await frameOf(card))

    // The read in flight changed nothing on screen; then one swap to the new number.
    expect(heldFrames).toBe(1)
    expect(frames.map((frame) => frame.number)).toEqual([scoreAtLoad, scoreAfterPull])
    // Never 0, never an empty ring, never another card kind.
    expect(window.every((card) => card.kind === 'number')).toBe(true)
    frames.forEach((frame) => {
      expect(frame.ring).toBe(true)
      expect(frame.number).toBeGreaterThan(0)
    })
    // The status line is there with text in every frame (never blank, never the waiting line in between).
    frames.forEach((frame) => expect(frame.status).toMatch(/\S/))
    expect(window.map((card) => (card.kind === 'number' ? card.status.kind : card.kind))).toEqual(['trend', 'trend'])
    expect(frames[0]!.status).toBe('3 higher than last week')
    // Same reserved rows in every frame: the card keeps its height.
    expect(new Set(frames.map((frame) => frame.rows))).toEqual(new Set([frames[0]!.rows]))
  })
})
