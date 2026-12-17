import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { calculateScore } from '@tothe100/core-scoring'
import { createFocusRepository, type createFocusDaysRepository, type FocusInput, type SqlDatabase } from '@tothe100/platform-storage'
import { AppState } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { FocusDetailScreen, HomeScreen } from './components'
import { focusClockFor } from './focusDays'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-37 (Malik M-08): the focus-detail cases where the clock matters. focus-detail 5.3 and 12 (cases 8, 9, 12),
// focus-days test plan 4.6a (FD-C1 to FD-C4). The focus started on Monday 30 November; the review day is Sunday
// 6 December, so the week runs 30 November to 6 December.

// Wraps the real calculation so a test can see whether a tap made the app work the score out again (case 9).
jest.mock('@tothe100/core-scoring', () => {
  const actual = jest.requireActual('@tothe100/core-scoring')
  return { ...actual, calculateScore: jest.fn(actual.calculateScore) }
})

const at = (date: number, hour: number, minute = 0) => new Date(2026, 11, date, hour, minute)

// The wall-clock time a phone set to `timeZone` shows at `instant`, as a local Date. Jest can't change the process
// time zone inside a test, and the app reads only local fields (`checkInDayFor`, `isMorningWindow`), so this is what
// the app sees after the phone changes zone (FD-C3).
const wallClockIn = (instant: Date, timeZone: string): Date => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(instant)
  const part = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((value) => value.type === type)?.value)
  return new Date(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'))
}

const writeOptions = { updatedAt: '2026-11-30T10:00:00.000Z', newId: (() => { let id = 0; return () => `seed-${(id += 1)}` })() }

const focusRow: FocusInput = { weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] }

const seedFocus = async (db: SqlDatabase) => {
  await createFocusRepository(db).saveFocus(focusRow, writeOptions)
}

const known = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1960, sex: 'female' as const, heightCm: 165, weightKg: 70, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

// The phone's clock, moved by the test. The screen only reads it when it appears or the app returns to the front.
const clock = { now: at(2, 14) }
const appStateListeners: ((state: string) => void)[] = []

beforeEach(() => {
  appStateListeners.length = 0
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.push(listener as (state: string) => void)
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>
  })
})

afterEach(() => jest.restoreAllMocks())

// The app comes back to the front at `time`: the screen works its state out again (5.3).
const returnToAppAt = async (time: Date) => {
  clock.now = time
  await act(async () => appStateListeners.forEach((listener) => listener('active')))
}

// The phone's clock moves on with the screen left open: nothing is worked out again.
const timePasses = (time: Date) => {
  clock.now = time
}

const renderDetail = async (openedAt: Date, extra: { records?: ReturnType<typeof checkInRecord>[]; withHome?: boolean } = {}) => {
  clock.now = openedAt
  const harness = await setUpWeeklyReview({
    now: openedAt,
    onboarding: known,
    records: extra.records,
    seed: seedFocus,
    services: { now: () => clock.now },
  })
  await render(
    <harness.Providers>
      {extra.withHome ? <HomeScreen onOpen={jest.fn()} /> : null}
      <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />
    </harness.Providers>,
  )
  await screen.findByTestId('focus.detail.progress')
  return harness
}

const storedDays = async (harness: { focusDaysRepository: ReturnType<typeof createFocusDaysRepository> }) =>
  (await harness.focusDaysRepository.listFocusDays('2026-11-30')).map((row) => `${row.day} marked ${row.markedOn}`)

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))

describe('the focus clock at the edges (FD-C1, FD-C2)', () => {
  it('FD-C1: 03:59 is still the day before; 04:00 is the new check-in day', () => {
    expect(focusClockFor(at(9, 3, 59)).today).toBe('2026-12-08')
    expect(focusClockFor(at(9, 4, 0)).today).toBe('2026-12-09')
  })

  it('FD-C2: the morning window is open at 11:59 and shut at 12:00 and 12:01; it opens at 04:00, not 03:59', () => {
    expect(focusClockFor(at(9, 11, 59)).inMorningWindow).toBe(true)
    expect(focusClockFor(at(9, 12, 0)).inMorningWindow).toBe(false)
    expect(focusClockFor(at(9, 12, 1)).inMorningWindow).toBe(false)
    expect(focusClockFor(at(9, 3, 59)).inMorningWindow).toBe(false)
    expect(focusClockFor(at(9, 4, 0)).inMorningWindow).toBe(true)
  })

  it('FD-C3: the day follows the local time where the phone is at the refresh (Baku, Tokyo, New York)', () => {
    // 22:30 UTC on 8 December: 02:30 on 9 Dec in Baku (UTC+4), 07:30 on 9 Dec in Tokyo (UTC+9), 17:30 on 8 Dec in New York.
    const instant = new Date(Date.UTC(2026, 11, 8, 22, 30))
    expect(focusClockFor(wallClockIn(instant, 'Asia/Baku'))).toEqual({ today: '2026-12-08', inMorningWindow: false })
    expect(focusClockFor(wallClockIn(instant, 'Asia/Tokyo'))).toEqual({ today: '2026-12-09', inMorningWindow: true })
    expect(focusClockFor(wallClockIn(instant, 'America/New_York'))).toEqual({ today: '2026-12-08', inMorningWindow: false })
  })
})

describe('focus detail across 04:00 (case 8 as settled in focus-detail 13.1)', () => {
  it('a tap at 22:00 keeps its Undo at 03:30; from 04:00 the day stays counted and no Undo shows anywhere', async () => {
    const harness = await renderDetail(at(2, 22))
    await press('focus.detail.doneToday')
    expect(await screen.findByTestId('focus.detail.undoToday')).toBeTruthy()

    await returnToAppAt(at(3, 3, 30))
    expect(screen.getByTestId('focus.detail.undoToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')

    await returnToAppAt(at(3, 4, 1))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.undoToday')).toBeNull()
    // Yesterday was counted by a tap made yesterday: G shows nothing (13.1 item 2); the day list keeps it.
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.undoYesterday')).toBeNull()
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Wednesday')
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')

    await returnToAppAt(at(3, 12, 0))
    expect(screen.queryByTestId('focus.detail.undoToday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.undoYesterday')).toBeNull()
    expect(await storedDays(harness)).toEqual(['2026-12-02 marked 2026-12-02'])
  })

  it('"Done yesterday" at 10:00 keeps its Undo at 11:59; at 12:00 the Undo is gone and the day stays counted', async () => {
    await renderDetail(at(3, 10))
    await press('focus.detail.doneYesterday')
    expect(await screen.findByTestId('focus.detail.undoYesterday')).toBeTruthy()

    await returnToAppAt(at(3, 11, 59))
    expect(screen.getByTestId('focus.detail.undoYesterday')).toBeTruthy()

    await returnToAppAt(at(3, 12, 0))
    expect(screen.queryByTestId('focus.detail.undoYesterday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.state.countedYesterday')).toBeNull()
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Wednesday')
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
  })

  it('FD-C4: a screen opened at 03:55 keeps its buttons at 04:01; the tap counts the day the button showed', async () => {
    const harness = await renderDetail(at(3, 3, 55))
    timePasses(at(3, 4, 1))
    // Still 2 December's "Done today", and no yesterday block: nothing changed under the finger.
    expect(screen.getByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
    await press('focus.detail.doneToday')
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(await storedDays(harness)).toEqual(['2026-12-02 marked 2026-12-02'])

    // The next refresh shows the new day.
    await returnToAppAt(at(3, 4, 2))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Wednesday')
  })

  it('FD-C4: an Undo tapped at 04:01 on a screen opened at 03:55 takes back the day it showed', async () => {
    const harness = await renderDetail(at(3, 3, 50))
    await press('focus.detail.doneToday')
    await screen.findByTestId('focus.detail.undoToday')
    timePasses(at(3, 4, 1))
    await press('focus.detail.undoToday')
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('0 of 5 days')
    expect(await storedDays(harness)).toEqual([])
  })
})

describe('focus detail across 12:00 (case 12)', () => {
  it('open at 11:59, "Done yesterday" tapped at 12:01 counts yesterday; reopened at 12:02 the yesterday block is gone', async () => {
    const harness = await renderDetail(at(3, 11, 59))
    timePasses(at(3, 12, 1))
    await press('focus.detail.doneYesterday')
    expect(await screen.findByTestId('focus.detail.state.countedYesterday')).toBeTruthy()
    expect(await storedDays(harness)).toEqual(['2026-12-02 marked 2026-12-03'])

    await returnToAppAt(at(3, 12, 2))
    expect(screen.queryByTestId('focus.detail.state.countedYesterday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.undoYesterday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
  })

  it('a yesterday Undo tapped at 12:01 on a screen opened before 12:00 still takes yesterday back (5.3)', async () => {
    const harness = await renderDetail(at(3, 11, 50))
    await press('focus.detail.doneYesterday')
    await screen.findByTestId('focus.detail.undoYesterday')
    timePasses(at(3, 12, 1))
    await press('focus.detail.undoYesterday')
    expect(await screen.findByTestId('focus.detail.doneYesterday')).toBeTruthy()
    expect(await storedDays(harness)).toEqual([])
  })
})

describe('focus detail when the phone changes time zone (FD-C3, FD-Y6)', () => {
  it('Baku to Tokyo to New York: the day follows the local time at each refresh and no day counts twice', async () => {
    // 23:00 on 2 December in Baku.
    const harness = await renderDetail(wallClockIn(new Date(Date.UTC(2026, 11, 2, 19, 0)), 'Asia/Baku'))
    await press('focus.detail.doneToday')
    await screen.findByTestId('focus.detail.state.countedToday')

    // Lands in Tokyo: 11:30 on 3 December there. 2 December is yesterday, counted, so it can't be marked again.
    await returnToAppAt(wallClockIn(new Date(Date.UTC(2026, 11, 3, 2, 30)), 'Asia/Tokyo'))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
    await press('focus.detail.doneToday')
    await screen.findByTestId('focus.detail.state.countedToday')
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('2 of 5 days')

    // Flies on to New York, back across the date line: 22:00 on 2 December there. Today is 2 December again, already
    // counted; 3 December stays counted; nothing is added.
    await returnToAppAt(wallClockIn(new Date(Date.UTC(2026, 11, 3, 3, 0)), 'America/New_York'))
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('2 of 5 days')
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Wednesday, Thursday')
    expect(await storedDays(harness)).toEqual(['2026-12-02 marked 2026-12-02', '2026-12-03 marked 2026-12-03'])
  })
})

describe('focus days never touch the score (case 9, FD-S1)', () => {
  const sleepNight = (offset: number) => ({
    sleepStart: new Date(2026, 11, 1 + offset, 23, 0).toISOString(),
    sleepEnd: new Date(2026, 11, 2 + offset, 7, 0).toISOString(),
  })
  const foodAnswers = { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }
  // Six areas measured on Wednesday 2 December, so Home shows a number.
  const records = [-3, -2, -1, 0].map((offset) => checkInRecord(addDays('2026-12-02', offset), { ...sleepNight(offset), ...(offset >= -2 ? foodAnswers : {}) }))

  it('Done today and Undo leave the score number as it was and never work the score out again', async () => {
    const harness = await renderDetail(at(2, 14), { records, withHome: true })
    const scoreNumber = () => screen.getByTestId('home.score.number', { includeHiddenElements: true }).props.children as number
    const before = scoreNumber()
    const checkIns = JSON.stringify(harness.checkInStore.records)
    const calculations = jest.mocked(calculateScore).mock.calls.length
    expect(calculations).toBeGreaterThan(0)

    await press('focus.detail.doneToday')
    await screen.findByTestId('focus.detail.undoToday')
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('1 of 5 days')
    expect(scoreNumber()).toBe(before)

    await press('focus.detail.undoToday')
    await screen.findByTestId('focus.detail.doneToday')
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('0 of 5 days')
    expect(scoreNumber()).toBe(before)

    expect(jest.mocked(calculateScore).mock.calls.length).toBe(calculations)
    expect(JSON.stringify(harness.checkInStore.records)).toBe(checkIns)
  })
})

// RF-52 (Sulaman S-07): a quick double tap queues two writes before the screen redraws. Each queued write must see the
// rows the one before it stored, so the second tap stores nothing.
describe('focus detail double taps (RF-52)', () => {
  // Both presses land in one act, before React draws the first tap's result (two `fireEvent.press` calls would overlap
  // their acts). `onClick` is the Pressable's own press handler on the host view.
  const doubleTap = async (testID: string) => {
    const { onClick } = screen.getByTestId(testID).props as { onClick: (event: object) => void }
    const event = { nativeEvent: {}, persist: () => undefined, stopPropagation: () => undefined }
    await act(async () => {
      onClick(event)
      onClick(event)
    })
  }

  it('a double tap on "Done today" stores one row', async () => {
    const harness = await renderDetail(at(2, 14))
    await doubleTap('focus.detail.doneToday')
    expect(await screen.findByTestId('focus.detail.undoToday')).toBeTruthy()
    expect(await storedDays(harness)).toEqual(['2026-12-02 marked 2026-12-02'])
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
  })

  it('a double tap on "Done yesterday" stores one row', async () => {
    const harness = await renderDetail(at(3, 11, 50))
    await doubleTap('focus.detail.doneYesterday')
    expect(await screen.findByTestId('focus.detail.undoYesterday')).toBeTruthy()
    expect(await storedDays(harness)).toEqual(['2026-12-02 marked 2026-12-03'])
  })
})
