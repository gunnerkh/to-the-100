import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createFocusRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { AccessibilityInfo } from 'react-native'
import { FocusDetailScreen } from './components'
import { createMemoryFocusDaysStore, type FocusDaysStore } from './focusDaysStore'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// The test renderer has no native views, so findNodeHandle would answer null and nothing would be focused. Here it
// answers the testID of the element itself, so each test can see which element got screen-reader focus. A testID in
// `mockOffScreen` answers null, as a control that is not on the screen does.
const mockOffScreen = new Set<string>()
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    {
      findNodeHandle: (instance: { props?: { testID?: string } } | null) => {
        const testID = instance?.props?.testID ?? null
        return testID && !mockOffScreen.has(testID) ? testID : null
      },
    },
    jest.requireActual('react-native'),
  ),
)

// RF-56 (a) and (b), focus-detail.md S11, S13 and 5.1. Wednesday 2 December 2026; the focus started on Monday.
const at = (hour: number) => new Date(2026, 11, 2, hour, 0)
const writeOptions = { updatedAt: '2026-11-30T10:00:00.000Z', newId: (() => { let id = 0; return () => `seed-${(id += 1)}` })() }

const seedFocus = async (db: SqlDatabase) => {
  await createFocusRepository(db).saveFocus(
    { weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] },
    writeOptions,
  )
}

const known = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: true },
  alcohol: 'yes' as const,
  profile: { birthYear: 1960, sex: 'female' as const, heightCm: 165, weightKg: 70, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

const renderDetail = async (setup: WeeklyReviewSetup = {}) => {
  const harness = await setUpWeeklyReview({ now: at(14), onboarding: known, seed: seedFocus, ...setup })
  await render(
    <harness.Providers>
      <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />
    </harness.Providers>,
  )
  return harness
}

let focus: jest.SpyInstance
let announce: jest.SpyInstance

beforeEach(() => {
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
})

afterEach(() => {
  mockOffScreen.clear()
  jest.useRealTimers()
  focus.mockRestore()
  announce.mockRestore()
})

describe('focus detail loading (S11, RF-56 a)', () => {
  // A read that never settles keeps the screen in S11.
  const stuckStore = (): FocusDaysStore => ({ ...createMemoryFocusDaysStore(), listFocusDays: () => new Promise(() => undefined) })

  it('shows a skeleton read as "Loading…", no spinner, and the "Loading…" text after a second', async () => {
    jest.useFakeTimers()
    await renderDetail({ focusDaysStore: stuckStore() })
    const skeleton = screen.getByTestId('focus.detail.loading')
    expect(skeleton.props.accessibilityLabel).toBe('Loading…')
    expect(skeleton.props.accessibilityState).toEqual({ busy: true })
    expect(JSON.stringify(screen.toJSON())).not.toContain('ActivityIndicator')
    await act(() => jest.advanceTimersByTime(999))
    expect(screen.queryByTestId('focus.detail.loadingText')).toBeNull()
    await act(() => jest.advanceTimersByTime(1))
    expect(screen.getByTestId('focus.detail.loadingText')).toHaveTextContent('Loading…')
  })

  it('leaving before a second clears the timer: nothing is set after unmount', async () => {
    jest.useFakeTimers()
    const setTimer = jest.spyOn(global, 'setTimeout')
    const clearTimer = jest.spyOn(global, 'clearTimeout')
    await renderDetail({ focusDaysStore: stuckStore() })
    expect(screen.getByTestId('focus.detail.loading')).toBeTruthy()
    const loadingTimer = setTimer.mock.results[setTimer.mock.calls.findIndex(([, delay]) => delay === 1000)]?.value
    expect(loadingTimer).toBeDefined()
    await act(() => jest.advanceTimersByTime(500))
    await act(() => screen.unmount())
    expect(clearTimer).toHaveBeenCalledWith(loadingTimer)
    setTimer.mockRestore()
    clearTimer.mockRestore()
  })
})

describe('focus detail screen-reader focus (5.1, S13, RF-56 b)', () => {
  it('Done today moves focus to "Counted for today"; Undo moves it back to "Done today"', async () => {
    await renderDetail()
    await fireEvent.press(await screen.findByTestId('focus.detail.doneToday'))
    await screen.findByTestId('focus.detail.state.countedToday')
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.state.countedToday'))

    await fireEvent.press(screen.getByTestId('focus.detail.undoToday'))
    await screen.findByTestId('focus.detail.doneToday')
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.doneToday'))
  })

  it('yesterday the same way: Done yesterday to "Counted for yesterday", its Undo back to "Done yesterday"', async () => {
    await renderDetail({ now: at(11) })
    await fireEvent.press(await screen.findByTestId('focus.detail.doneYesterday'))
    await screen.findByTestId('focus.detail.state.countedYesterday')
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.state.countedYesterday'))

    await fireEvent.press(screen.getByTestId('focus.detail.undoYesterday'))
    await screen.findByTestId('focus.detail.doneYesterday')
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.doneYesterday'))
  })

  it('a failed save is announced and takes focus, again on a second failure', async () => {
    const store = createMemoryFocusDaysStore()
    store.failNextWrite = true
    await renderDetail({ focusDaysStore: store })
    await fireEvent.press(await screen.findByTestId('focus.detail.doneToday'))
    await screen.findByTestId('focus.detail.state.saveError')
    expect(announce).toHaveBeenCalledWith("Couldn't save that. Try again.")
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.state.saveError'))

    focus.mockClear()
    store.failNextWrite = true
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.state.saveError'))
  })

  it('when the control focus should go to is not on the screen, focus goes to the progress line (E)', async () => {
    mockOffScreen.add('focus.detail.state.countedToday')
    await renderDetail()
    await fireEvent.press(await screen.findByTestId('focus.detail.doneToday'))
    await screen.findByTestId('focus.detail.state.countedToday')
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith('focus.detail.progress'))
    expect(focus).not.toHaveBeenCalledWith('focus.detail.state.countedToday')
  })
})
